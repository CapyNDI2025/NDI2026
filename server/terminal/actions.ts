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
/**
 * Caractères affichés sur deux colonnes (emoji, pictogrammes, idéogrammes) et leurs liants : le terminal
 * compte une colonne par caractère, ils feraient déborder les 80 colonnes. Ni quantificateur ni groupe : pas de ReDoS.
 */
const WIDE_CHARS = /[\u{1100}-\u{115F}\u{2600}-\u{27BF}\u{2E80}-\u{A4CF}\u{AC00}-\u{D7A3}\u{F900}-\u{FAFF}\u{FF00}-\u{FF60}\u{FFE0}-\u{FFE6}\u{1F000}-\u{10FFFF}]/gu
const JOINERS = /\u{200D}|\u{FE0E}|\u{FE0F}/gu
const MIN_DAYS = 3
const MAX_DAYS = 30
const DEFAULT_DAYS = 7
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

/** `jours=` : durée de la mission en jours de jeu, de 3 à 30 (7 par défaut). `null` si hors bornes. */
export function missionLength(form: URLSearchParams): number | null {
  const raw = form.get('jours') ?? String(DEFAULT_DAYS)
  if (!/^\d{1,2}$/.test(raw)) return null
  const days = Number(raw)
  return days >= MIN_DAYS && days <= MAX_DAYS ? days : null
}

/** Création de perso : nom obligatoire, rôle au choix, mission de `jours=` jours qui commence aujourd'hui. */
export function requestFromForm(
  form: URLSearchParams,
  now: number,
): { readonly request: AccessRequest } | { readonly errors: readonly string[] } {
  const days = missionLength(form)
  if (days === null) return { errors: [`Durée invalide : jours=${MIN_DAYS} à ${MAX_DAYS} (${DEFAULT_DAYS} par défaut).`] }
  const fullName = fit(clean(form.get('nom') ?? '').replaceAll(WIDE_CHARS, '').replaceAll(JOINERS, '').replaceAll(/\s+/g, ' ').trim(), MAX_NAME)
  const { request, errors } = validateRequest(
    {
      fullName,
      email: `${makeLogin(fullName)}@expedition.example`,
      expeditionRole: ROLES.get(form.get('role') ?? 'exploration') ?? '',
      missionStart: epochToIsoDate(now),
      missionEnd: epochToIsoDate(now + days * DAY_MS),
      equipment: ['satellite-phone', 'gps-beacon'],
      motivation: clean(form.get('motivation') ?? DEFAULT_MOTIVATION),
    },
    epochToIsoDate(now),
  )
  return request === null ? { errors: Object.values(errors) } : { request }
}
