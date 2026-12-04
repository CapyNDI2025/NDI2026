import { applyEvent, createAccount, makeLogin, uniqueLogin } from './machine.ts'
import {
  notificationForAcknowledgement,
  notificationForEvent,
  notificationForSubmission,
  reminderNotification,
} from './notifications.ts'
import { completeStep } from './onboarding.ts'
import { dueClosures, dueReminders, markReminderSent } from './schedule.ts'
import { seedState } from './seed.ts'
import type {
  AccessRequest,
  Account,
  AccountStatus,
  Actor,
  LifecycleError,
  LifecycleEvent,
  LifecycleState,
  Notification,
  OnboardingStepId,
  StaffMember,
} from './types.ts'

/**
 * Moteur pur du cycle de vie, partagé par le front (mode local) et le serveur Node :
 * aucune dépendance au DOM, horloge et identifiants injectés, entrées jamais modifiées.
 */

/** Source d'identifiants fournie par l'appelant (UUID en production, compteur déterministe en test). */
export interface IdSource {
  readonly next: () => string
}

export type EngineError = LifecycleError | 'not_found' | 'unknown_user'

export type EngineResult =
  | { readonly ok: true; readonly state: LifecycleState }
  | { readonly ok: false; readonly error: EngineError }

/** Auteur des traitements automatiques, comme la fermeture arrivée à échéance. */
export const SYSTEM_ACTOR: Actor = { id: 'system', role: 'system' }

/** Statuts où le membre peut avancer dans sa prise en main. */
const ONBOARDING_STATUSES: readonly AccountStatus[] = ['active', 'closure_scheduled']

const APPROVE: LifecycleEvent = { type: 'approve' }
const CLOSE: LifecycleEvent = { type: 'close' }

interface Target {
  readonly actor: Actor
  readonly account: Account
}

/** Issue d'une transition : en cas d'erreur, l'état est renvoyé inchangé. */
interface Outcome {
  readonly state: LifecycleState
  readonly error: EngineError | null
}

/** Ce qui annonce le statut actuel d'un compte dans la boîte de démo. */
type Announcement = 'submission' | LifecycleEvent

function fail(error: EngineError): EngineResult {
  return { ok: false, error }
}

function succeed(state: LifecycleState): EngineResult {
  return { ok: true, state }
}

function findAccount(state: LifecycleState, accountId: string): Account | undefined {
  return state.accounts.find((account) => account.id === accountId)
}

function withAccount(state: LifecycleState, account: Account): LifecycleState {
  return { ...state, accounts: state.accounts.map((item) => (item.id === account.id ? account : item)) }
}

function withNotifications(state: LifecycleState, added: readonly Notification[]): LifecycleState {
  return { ...state, notifications: [...state.notifications, ...added] }
}

function accountsAmong(state: LifecycleState, accountIds: readonly string[]): readonly Account[] {
  return state.accounts.filter((account) => accountIds.includes(account.id))
}

/** Acteur connu et compte existant, ou l'erreur correspondante. */
function locate(state: LifecycleState, accountId: string, userId: string): Target | EngineError {
  const actor = resolveActor(state, userId)
  if (actor === null) {
    return 'unknown_user'
  }
  const account = findAccount(state, accountId)
  return account ? { actor, account } : 'not_found'
}

/**
 * Identifiant de l'approbation : celui du nom, suffixé s'il est déjà porté par un autre compte,
 * quel que soit son statut (un compte fermé garde le sien tant que ses données existent).
 */
function withUniqueLogin(state: LifecycleState, account: Account): Account {
  const taken = new Set(state.accounts.flatMap((other) => (other.id === account.id || other.login === null ? [] : [other.login])))
  return { ...account, login: uniqueLogin(makeLogin(account.request.fullName), taken) }
}

function transition(
  state: LifecycleState,
  { actor, account }: Target,
  event: LifecycleEvent,
  ids: IdSource,
  now: number,
): Outcome {
  const result = applyEvent(account, event, { now, actor, entryId: ids.next() })
  if (!result.ok) {
    return { state, error: result.error }
  }
  const updated = event.type === 'approve' ? withUniqueLogin(state, result.value) : result.value
  const notification = notificationForEvent(event, updated, state.staff, ids.next(), now)
  return { state: withNotifications(withAccount(state, updated), [notification]), error: null }
}

function sendReminder(state: LifecycleState, account: Account, ids: IdSource, now: number): LifecycleState {
  const reminded = markReminderSent(account, now)
  const notification = reminderNotification(reminded, state.staff, ids.next(), now)
  return withNotifications(withAccount(state, reminded), [notification])
}

/** `dueClosures` garantit le statut et l'échéance : la fermeture par le système aboutit. */
function closeAccount(state: LifecycleState, account: Account, ids: IdSource, now: number): LifecycleState {
  return transition(state, { actor: SYSTEM_ACTOR, account }, CLOSE, ids, now).state
}

function announcementOf(status: AccountStatus, note: string | null): Announcement | null {
  if (status === 'submitted') {
    return 'submission'
  }
  if (status === 'active') {
    return APPROVE
  }
  return status === 'paused' && note !== null ? { type: 'pause', reason: note } : null
}

/** Notification de démo datée de l'entrée d'historique qui a mené au statut actuel (sinon `now`). */
function announce(account: Account, staff: readonly StaffMember[], ids: IdSource, now: number): readonly Notification[] {
  const arrival = account.history.findLast((entry) => entry.to === account.status)
  const announcement = announcementOf(account.status, arrival?.note ?? null)
  if (announcement === null) {
    return []
  }
  const at = arrival?.at ?? now
  const id = ids.next()
  if (announcement === 'submission') {
    return [notificationForSubmission(account, staff, id, at), notificationForAcknowledgement(account, ids.next(), at)]
  }
  return [notificationForEvent(announcement, account, staff, id, at)]
}

/** Heure de la démo : heure réelle décalée par le voyage dans le temps. */
export function currentTime(state: LifecycleState, realNow: number): number {
  return realNow + state.clockOffsetMs
}

/** Membre du QG → son rôle ; titulaire d'un compte → `member` ; inconnu → `null`. */
export function resolveActor(state: LifecycleState, userId: string): Actor | null {
  const staffMember = state.staff.find((member) => member.id === userId)
  if (staffMember) {
    return { id: staffMember.id, role: staffMember.role }
  }
  return findAccount(state, userId) ? { id: userId, role: 'member' } : null
}

/** Nouvelle demande : consomme quatre identifiants (compte, entrée d'historique, notifications aux admins et au demandeur). */
export function submitRequest(
  state: LifecycleState,
  request: AccessRequest,
  ids: IdSource,
  now: number,
): { readonly state: LifecycleState; readonly accountId: string } {
  const accountId = ids.next()
  const actor: Actor = { id: accountId, role: 'member' }
  const account = createAccount(request, accountId, { now, actor, entryId: ids.next() })
  const notifications = [
    notificationForSubmission(account, state.staff, ids.next(), now),
    notificationForAcknowledgement(account, ids.next(), now),
  ]
  return { state: withNotifications({ ...state, accounts: [...state.accounts, account] }, notifications), accountId }
}

/** Applique un événement au nom de `userId`, puis ajoute la notification correspondante. */
export function dispatch(
  state: LifecycleState,
  accountId: string,
  event: LifecycleEvent,
  userId: string,
  ids: IdSource,
  now: number,
): EngineResult {
  const target = locate(state, accountId, userId)
  if (typeof target === 'string') {
    return fail(target)
  }
  const outcome = transition(state, target, event, ids, now)
  return outcome.error === null ? succeed(outcome.state) : fail(outcome.error)
}

/** Étape de prise en main, par le seul titulaire d'un compte actif ; aucune notification. */
export function completeOnboarding(
  state: LifecycleState,
  accountId: string,
  stepId: OnboardingStepId,
  userId: string,
  now: number,
): EngineResult {
  const target = locate(state, accountId, userId)
  if (typeof target === 'string') {
    return fail(target)
  }
  const { actor, account } = target
  if (actor.role !== 'member' || actor.id !== account.id) {
    return fail('forbidden')
  }
  if (!ONBOARDING_STATUSES.includes(account.status)) {
    return fail('invalid_transition')
  }
  const next = completeStep(account, stepId, now)
  return succeed(next === account ? state : withAccount(state, next))
}

/** Échéances : tous les rappels dus, puis toutes les fermetures dues ; même référence si rien n'est dû. */
export function tick(state: LifecycleState, ids: IdSource, now: number): LifecycleState {
  const reminded = accountsAmong(state, dueReminders(state.accounts, now)).reduce(
    (current, account) => sendReminder(current, account, ids, now),
    state,
  )
  return accountsAmong(reminded, dueClosures(reminded.accounts, now)).reduce(
    (current, account) => closeAccount(current, account, ids, now),
    reminded,
  )
}

/** Messages reçus par `userId`, du plus récent au plus ancien (à égalité, le dernier ajouté d'abord). */
export function inboxFor(state: LifecycleState, userId: string): readonly Notification[] {
  return state.notifications
    .filter((notification) => notification.to.includes(userId))
    .toReversed()
    .toSorted((a, b) => b.at - a.at)
}

export function advanceClock(state: LifecycleState, ms: number): LifecycleState {
  return { ...state, clockOffsetMs: state.clockOffsetMs + ms }
}

export function resetClock(state: LifecycleState): LifecycleState {
  return state.clockOffsetMs === 0 ? state : { ...state, clockOffsetMs: 0 }
}

/**
 * Données de démo avec une boîte de réception crédible : demande reçue (comptes `submitted`),
 * récapitulatif d'activation (comptes `active`), mise en pause et son motif (comptes `paused`).
 */
export function bootstrapState(seed: LifecycleState, ids: IdSource, now: number): LifecycleState {
  return withNotifications(
    seed,
    seed.accounts.flatMap((account) => announce(account, seed.staff, ids, now)),
  )
}

/** Démo remise à neuf à l'heure réelle `now` : données de démonstration, leur boîte de réception, horloge au présent. */
export function resetDemo(ids: IdSource, now: number): LifecycleState {
  return bootstrapState(seedState(now), ids, now)
}
