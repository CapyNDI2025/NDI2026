import { DAY_MS } from '../../src/features/account-lifecycle/config.ts'
import type { EngineError } from '../../src/features/account-lifecycle/engine.ts'
import { epochToIsoDate } from '../../src/features/account-lifecycle/format.ts'
import { availableEvents, makeLogin } from '../../src/features/account-lifecycle/machine.ts'
import type {
  AccessRequest,
  Account,
  ExpeditionRole,
  LifecycleEvent,
  LifecycleEventType,
  LifecycleState,
} from '../../src/features/account-lifecycle/types.ts'
import { validateRequest } from '../../src/features/account-lifecycle/validation.ts'
import { clean } from './ansi.ts'
import { fit } from './layout.ts'
import type { MenuEntry } from './menu.ts'

/** Décisions du QG accessibles au terminal, avec leur verbe français dans `action=`. */
const DECISIONS = {
  examiner: 'start_review',
  valider: 'approve',
  pause: 'pause',
  reprendre: 'resume',
  refuser: 'reject',
} as const satisfies Record<string, LifecycleEventType>

type Verb = keyof typeof DECISIONS

/** `role=` en français ; une `Map` pour qu'aucune clé héritée (`constructor`…) ne passe pour un rôle. */
const ROLES: ReadonlyMap<string, ExpeditionRole> = new Map([
  ['exploration', 'explorer'],
  ['medecine', 'medic'],
  ['logistique', 'logistician'],
  ['science', 'scientist'],
])

const MAX_NAME = 40
const DEFAULT_MOTIVATION = 'Candidature transmise depuis le terminal du QG.'

export const ERROR_MESSAGES: Readonly<Record<EngineError, string>> = {
  forbidden: 'Le QG n’a pas le droit de prendre cette décision.',
  invalid_transition: 'Cette décision n’est pas possible au statut actuel du dossier.',
  missing_reason: 'Un motif est obligatoire : ajoutez &motif=... à la commande.',
  closure_too_soon: 'La fermeture doit être programmée au moins 3 jours à l’avance.',
  not_found: 'Dossier introuvable.',
  unknown_user: 'Membre du QG inconnu.',
}

function isVerb(value: string): value is Verb {
  return Object.hasOwn(DECISIONS, value)
}

/** `action=valider` devient `{ type: 'approve' }` ; `motif=` accompagne une pause ou un refus. */
export function eventFromForm(form: URLSearchParams): LifecycleEvent | null {
  const verb = form.get('action') ?? ''
  if (!isVerb(verb)) return null
  const type = DECISIONS[verb]
  if (type === 'pause' || type === 'reject') return { type, reason: clean(form.get('motif') ?? '').trim() }
  return { type }
}

/** Identifiant du membre du QG au nom duquel le terminal décide : l'administration. */
export function adminId(state: LifecycleState): string | null {
  return state.staff.find((member) => member.role === 'admin')?.id ?? null
}

/** Commandes de décision proposées sur un dossier, selon ce que son statut permet. */
export function decisionEntries(state: LifecycleState, account: Account, number: number): readonly MenuEntry[] {
  const admin = adminId(state)
  if (admin === null) return []
  const allowed = availableEvents(account, { id: admin, role: 'admin' })
  const verbs = Object.keys(DECISIONS).filter(isVerb).filter((verb) => allowed.includes(DECISIONS[verb]))
  return verbs.map((verb) => {
    const reason = verb === 'pause' || verb === 'refuser' ? '&motif=Votre motif' : ''
    return { label: `Décision du QG : ${verb}`, path: `/aventurier/${number}`, form: `action=${verb}${reason}` }
  })
}

/** Candidature depuis le terminal : nom obligatoire, rôle au choix, mission d'un mois dans une semaine. */
export function requestFromForm(
  form: URLSearchParams,
  now: number,
): { readonly request: AccessRequest } | { readonly errors: readonly string[] } {
  const fullName = fit(clean(form.get('nom') ?? '').trim(), MAX_NAME)
  const start = now + 7 * DAY_MS
  const { request, errors } = validateRequest(
    {
      fullName,
      email: `${makeLogin(fullName)}@expedition.example`,
      expeditionRole: ROLES.get(form.get('role') ?? 'exploration') ?? '',
      missionStart: epochToIsoDate(start),
      missionEnd: epochToIsoDate(start + 30 * DAY_MS),
      equipment: ['satellite-phone', 'gps-beacon'],
      motivation: clean(form.get('motivation') ?? DEFAULT_MOTIVATION),
    },
    epochToIsoDate(now),
  )
  return request === null ? { errors: Object.values(errors) } : { request }
}
