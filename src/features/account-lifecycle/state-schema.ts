/**
 * Validation structurelle des données venues de l'extérieur (stockage, autre onglet, corps de requête).
 * Aucune dépendance au DOM : ce module est partagé avec le serveur Node.
 */
import { ONBOARDING_STEP_IDS } from './config.ts'
import { EQUIPMENT_LABELS, EVENT_LABELS, EXPEDITION_ROLE_LABELS, RETENTION_LABELS, STATUS_LABELS } from './labels.ts'
import type {
  AccessRequest,
  Account,
  ClosurePlan,
  HistoryEntry,
  LifecycleEvent,
  LifecycleEventType,
  LifecycleState,
  Notification,
  NotificationKind,
  StaffMember,
  StaffRole,
} from './types.ts'

type Guard<T> = (value: unknown) => value is T
type UnknownRecord = Readonly<Record<string, unknown>>
type Fields = Readonly<Record<string, Guard<unknown>>>
/** Une garde par champ : `tsc` signale tout champ du contrat oublié ici. */
type Shape<T> = { readonly [K in keyof T]-?: Guard<T[K]> }
/** Champs propres à chaque événement, hors `type`. */
type EventPayloadShapes = {
  readonly [K in LifecycleEventType]: Shape<Omit<Extract<LifecycleEvent, { readonly type: K }>, 'type'>>
}

const STAFF_ROLES: Readonly<Record<StaffRole, true>> = { admin: true, lead: true }

const NOTIFICATION_KINDS: Readonly<Record<NotificationKind, true>> = {
  request_received: true,
  request_acknowledged: true,
  review_started: true,
  request_paused: true,
  request_resumed: true,
  request_rejected: true,
  activation_recap: true,
  closure_scheduled: true,
  closure_cancelled: true,
  closure_reminder: true,
  account_closed: true,
}

const isRecord = (value: unknown): value is UnknownRecord => typeof value === 'object' && value !== null
const isString = (value: unknown): value is string => typeof value === 'string'
const isNumber = (value: unknown): value is number => Number.isFinite(value)

/** Clé propre de la table (jamais une propriété héritée comme `toString`). */
function keyOf<K extends string>(record: Readonly<Record<K, unknown>>): Guard<K> {
  return (value): value is K => isString(value) && Object.hasOwn(record, value)
}

function oneOf<T>(values: readonly T[]): Guard<T> {
  return (value): value is T => values.some((item) => item === value)
}

function nullable<T>(guard: Guard<T>): Guard<T | null> {
  return (value): value is T | null => value === null || guard(value)
}

function arrayOf<T>(guard: Guard<T>): Guard<readonly T[]> {
  return (value): value is readonly T[] => Array.isArray(value) && value.every(guard)
}

function hasFields(record: UnknownRecord, fields: Fields): boolean {
  return Object.entries(fields).every(([key, guard]) => guard(record[key]))
}

function objectOf<T>(shape: Shape<T>): Guard<T> {
  return (value): value is T => isRecord(value) && hasFields(value, shape)
}

const isAccountStatus = keyOf(STATUS_LABELS)
const isRetention = keyOf(RETENTION_LABELS)
const isEventType = keyOf(EVENT_LABELS)
const isNullableNumber = nullable(isNumber)
const isStringArray = arrayOf(isString)

/** Types et valeurs autorisées d'une demande ; les règles métier (dates, longueurs) restent au formulaire. */
export const isAccessRequest = objectOf<AccessRequest>({
  fullName: isString,
  email: isString,
  expeditionRole: keyOf(EXPEDITION_ROLE_LABELS),
  missionStart: isString,
  missionEnd: isString,
  equipment: arrayOf(keyOf(EQUIPMENT_LABELS)),
  motivation: isString,
})

const EVENT_PAYLOADS: EventPayloadShapes = {
  start_review: {},
  pause: { reason: isString },
  resume: {},
  approve: {},
  reject: { reason: isString },
  schedule_closure: { closeAt: isNumber, retention: isRetention },
  cancel_closure: {},
  close: {},
}

/** Forme d'un événement ; les droits, le motif non vide et les délais sont vérifiés par la machine à états. */
export function isLifecycleEvent(value: unknown): value is LifecycleEvent {
  return isRecord(value) && isEventType(value.type) && hasFields(value, EVENT_PAYLOADS[value.type])
}

export const isStaffMember = objectOf<StaffMember>({
  id: isString,
  displayName: isString,
  email: isString,
  role: keyOf(STAFF_ROLES),
})

const isClosurePlan = objectOf<ClosurePlan>({
  closeAt: isNumber,
  retention: isRetention,
  reminderSentAt: isNullableNumber,
})

const isHistoryEntry = objectOf<HistoryEntry>({
  id: isString,
  at: isNumber,
  actorId: isString,
  from: nullable(isAccountStatus),
  to: isAccountStatus,
  note: nullable(isString),
})

export const isAccount = objectOf<Account>({
  id: isString,
  request: isAccessRequest,
  status: isAccountStatus,
  createdAt: isNumber,
  updatedAt: isNumber,
  login: nullable(isString),
  closure: nullable(isClosurePlan),
  closedAt: isNullableNumber,
  purgeAt: isNullableNumber,
  onboardingDone: arrayOf(oneOf(ONBOARDING_STEP_IDS)),
  history: arrayOf(isHistoryEntry),
})

export const isNotification = objectOf<Notification>({
  id: isString,
  at: isNumber,
  kind: keyOf(NOTIFICATION_KINDS),
  accountId: isString,
  to: isStringArray,
  subject: isString,
  lines: isStringArray,
})

const isLifecycleState = objectOf<LifecycleState>({
  version: (value): value is 1 => value === 1,
  staff: arrayOf(isStaffMember),
  accounts: arrayOf(isAccount),
  notifications: arrayOf(isNotification),
  clockOffsetMs: isNumber,
})

/** État complet validé, ou `null` s'il est invalide ou d'une autre version. */
export function parseState(raw: unknown): LifecycleState | null {
  return isLifecycleState(raw) ? raw : null
}
