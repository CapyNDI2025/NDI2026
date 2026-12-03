import { DAY_MS, MIN_CLOSURE_DELAY_MS, RETENTION_DAYS } from './config.ts'
import { EVENT_LABELS } from './labels.ts'
import type {
  AccessRequest,
  Account,
  AccountStatus,
  Actor,
  ActorRole,
  HistoryEntry,
  LifecycleError,
  LifecycleEvent,
  LifecycleEventType,
  Result,
  TransitionContext,
} from './types.ts'

type EventOf<K extends LifecycleEventType> = Extract<LifecycleEvent, { readonly type: K }>

/** Ce qu'une transition réussie change dans le compte, en plus du statut et de l'historique. */
interface Change {
  readonly patch: Partial<Pick<Account, 'login' | 'closure' | 'closedAt' | 'purgeAt'>>
  readonly note: string | null
}

interface EffectInput<K extends LifecycleEventType> {
  readonly event: EventOf<K>
  readonly account: Account
  readonly now: number
}

/** Contrôles propres à l'événement (motif, délai, échéance) puis effet, acteur et statut déjà validés. */
type Effect<K extends LifecycleEventType> = (input: EffectInput<K>) => Result<Change>

interface Transition {
  readonly from: readonly AccountStatus[]
  readonly to: AccountStatus
  readonly roles: readonly ActorRole[]
  /** Le membre titulaire du compte peut aussi déclencher l'événement. */
  readonly owner: boolean
}

interface Rule<K extends LifecycleEventType> extends Transition {
  readonly effect: Effect<K>
}

const ADMIN_ONLY: readonly ActorRole[] = ['admin']
const STAFF_ROLES: readonly ActorRole[] = ['admin', 'lead']
const SYSTEM_ONLY: readonly ActorRole[] = ['system']

/** Ordre des actions proposées : celui de `EVENT_LABELS`, qui liste tous les événements. */
const EVENT_ORDER: readonly LifecycleEventType[] = Object.keys(EVENT_LABELS).filter(isEventType)

const LOGIN_FALLBACK = 'membre'

function isEventType(key: string): key is LifecycleEventType {
  return Object.hasOwn(EVENT_LABELS, key)
}

function ok<T>(value: T): Result<T> {
  return { ok: true, value }
}

function fail<T>(error: LifecycleError): Result<T> {
  return { ok: false, error }
}

function unchanged(): Result<Change> {
  return ok({ patch: {}, note: null })
}

function requireReason({ event }: { readonly event: { readonly reason: string } }): Result<Change> {
  const note = event.reason.trim()
  return note === '' ? fail('missing_reason') : ok({ patch: {}, note })
}

function assignLogin({ account }: EffectInput<'approve'>): Result<Change> {
  return ok({ patch: { login: makeLogin(account.request.fullName) }, note: null })
}

function planClosure({ event, now }: EffectInput<'schedule_closure'>): Result<Change> {
  if (!Number.isFinite(event.closeAt) || event.closeAt < now + MIN_CLOSURE_DELAY_MS) {
    return fail('closure_too_soon')
  }
  const closure = { closeAt: event.closeAt, retention: event.retention, reminderSentAt: null }
  return ok({ patch: { closure }, note: null })
}

function dropClosure(): Result<Change> {
  return ok({ patch: { closure: null }, note: null })
}

function closeAtDeadline({ account, now }: EffectInput<'close'>): Result<Change> {
  const { closure } = account
  if (closure === null || now < closure.closeAt) {
    return fail('invalid_transition')
  }
  const purgeAt = now + RETENTION_DAYS[closure.retention] * DAY_MS
  return ok({ patch: { closedAt: now, purgeAt }, note: null })
}

const RULES: { readonly [K in LifecycleEventType]: Rule<K> } = {
  start_review: { from: ['submitted'], to: 'in_review', roles: ADMIN_ONLY, owner: false, effect: unchanged },
  pause: { from: ['submitted', 'in_review'], to: 'paused', roles: ADMIN_ONLY, owner: false, effect: requireReason },
  resume: { from: ['paused'], to: 'in_review', roles: ADMIN_ONLY, owner: false, effect: unchanged },
  approve: { from: ['submitted', 'in_review'], to: 'active', roles: ADMIN_ONLY, owner: false, effect: assignLogin },
  reject: {
    from: ['submitted', 'in_review', 'paused'],
    to: 'rejected',
    roles: ADMIN_ONLY,
    owner: false,
    effect: requireReason,
  },
  schedule_closure: { from: ['active'], to: 'closure_scheduled', roles: STAFF_ROLES, owner: true, effect: planClosure },
  cancel_closure: { from: ['closure_scheduled'], to: 'active', roles: STAFF_ROLES, owner: true, effect: dropClosure },
  close: { from: ['closure_scheduled'], to: 'closed', roles: SYSTEM_ONLY, owner: false, effect: closeAtDeadline },
}

function isAuthorized({ roles, owner }: Transition, account: Account, actor: Actor): boolean {
  const isOwner = owner && actor.role === 'member' && actor.id === account.id
  return isOwner || roles.includes(actor.role)
}

function isPermitted(type: LifecycleEventType, account: Account, actor: Actor): boolean {
  const rule: Transition = RULES[type]
  return isAuthorized(rule, account, actor) && rule.from.includes(account.status)
}

function runEffect<K extends LifecycleEventType>(
  type: K,
  event: EventOf<K>,
  account: Account,
  now: number,
): Result<Change> {
  const effect: Effect<K> = RULES[type].effect
  return effect({ event, account, now })
}

function historyEntry(
  ctx: TransitionContext,
  from: AccountStatus | null,
  to: AccountStatus,
  note: string | null,
): HistoryEntry {
  return { id: ctx.entryId, at: ctx.now, actorId: ctx.actor.id, from, to, note }
}

/** Nouvelle demande d'accès : statut `submitted`, première entrée d'historique créée par `ctx.actor`. */
export function createAccount(request: AccessRequest, id: string, ctx: TransitionContext): Account {
  return {
    id,
    request,
    status: 'submitted',
    createdAt: ctx.now,
    updatedAt: ctx.now,
    login: null,
    closure: null,
    closedAt: null,
    purgeAt: null,
    onboardingDone: [],
    history: [historyEntry(ctx, null, 'submitted', null)],
  }
}

/** Acteur autorisé et statut source valide. Motif, délai et échéance de `close` : voir `applyEvent`. */
export function canApply(account: Account, event: LifecycleEvent, actor: Actor): boolean {
  return isPermitted(event.type, account, actor)
}

/**
 * Applique un événement sans modifier le compte reçu. Ordre des contrôles :
 * acteur (`forbidden`), statut source ou échéance (`invalid_transition`), puis motif ou délai.
 */
export function applyEvent(account: Account, event: LifecycleEvent, ctx: TransitionContext): Result<Account> {
  const rule: Transition = RULES[event.type]
  if (!isAuthorized(rule, account, ctx.actor)) {
    return fail('forbidden')
  }
  if (!rule.from.includes(account.status)) {
    return fail('invalid_transition')
  }
  const change = runEffect(event.type, event, account, ctx.now)
  if (!change.ok) {
    return change
  }
  const { patch, note } = change.value
  const entry = historyEntry(ctx, account.status, rule.to, note)
  return ok({ ...account, ...patch, status: rule.to, updatedAt: ctx.now, history: [...account.history, entry] })
}

/** Événements que l'acteur peut déclencher sur ce compte, dans l'ordre de `EVENT_LABELS`. */
export function availableEvents(account: Account, actor: Actor): readonly LifecycleEventType[] {
  return EVENT_ORDER.filter((type) => isPermitted(type, account, actor))
}

/**
 * « Léa Martin-Diallo » → `lea.martin-diallo` : minuscules, espaces remplacés par des points, accents détachés
 * par `NFD` puis retirés avec tout caractère hors `[a-z0-9.-]`. Sans lettre ni chiffre restant : `membre`.
 */
export function makeLogin(fullName: string): string {
  const login = fullName
    .normalize('NFD')
    .trim()
    .toLowerCase()
    .replaceAll(/\s+/g, '.')
    .replaceAll(/[^a-z0-9.-]/g, '')
  return /[a-z0-9]/.test(login) ? login : LOGIN_FALLBACK
}

/** `base` si libre, sinon `base2`, `base3`… : le premier suffixe numérique (à partir de 2) absent de `taken`. */
export function uniqueLogin(base: string, taken: ReadonlySet<string>): string {
  let login = base
  for (let suffix = 2; taken.has(login); suffix += 1) {
    login = `${base}${suffix}`
  }
  return login
}
