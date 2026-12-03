import { ONBOARDING_STEP_IDS, STORAGE_KEY } from './config.ts'
import { EQUIPMENT_LABELS, EXPEDITION_ROLE_LABELS, RETENTION_LABELS, STATUS_LABELS } from './labels.ts'
import type {
  AccessRequest,
  Account,
  ClosurePlan,
  HistoryEntry,
  LifecycleState,
  LifecycleStore,
  Notification,
  NotificationKind,
  StaffMember,
  StaffRole,
} from './types.ts'

/** Sous-ensemble de `BroadcastChannel` utilisé par le store (injectable dans les tests). */
export interface MessageChannelLike {
  postMessage(message: unknown): void
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void
  close(): void
}

interface BrowserStoreOptions {
  readonly storage: Storage
  readonly channel: MessageChannelLike | null
  readonly fallback: () => LifecycleState
}

type Guard<T> = (value: unknown) => value is T
/** Une garde par champ : `tsc` signale tout champ du contrat oublié ici. */
type Shape<T> = { readonly [K in keyof T]-?: Guard<T[K]> }

const STATE_CHANGED = 'state-changed'
const STAFF_ROLES: Readonly<Record<StaffRole, true>> = { admin: true, lead: true }
const NOTIFICATION_KINDS: Readonly<Record<NotificationKind, true>> = {
  request_received: true, review_started: true, request_paused: true, request_resumed: true,
  request_rejected: true, activation_recap: true, closure_scheduled: true,
  closure_cancelled: true, closure_reminder: true, account_closed: true,
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null
const isString = (value: unknown): value is string => typeof value === 'string'
const isNumber = (value: unknown): value is number => Number.isFinite(value)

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

function objectOf<T>(shape: Shape<T>): Guard<T> {
  const fields: readonly (readonly [string, Guard<unknown>])[] = Object.entries(shape)
  return (value): value is T => isRecord(value) && fields.every(([key, guard]) => guard(value[key]))
}

const isAccountStatus = keyOf(STATUS_LABELS)
const isNullableNumber = nullable(isNumber)
const isStringArray = arrayOf(isString)

const isStaffMember = objectOf<StaffMember>({
  id: isString,
  displayName: isString,
  email: isString,
  role: keyOf(STAFF_ROLES),
})

const isAccessRequest = objectOf<AccessRequest>({
  fullName: isString,
  email: isString,
  expeditionRole: keyOf(EXPEDITION_ROLE_LABELS),
  missionStart: isString,
  missionEnd: isString,
  equipment: arrayOf(keyOf(EQUIPMENT_LABELS)),
  motivation: isString,
})

const isClosurePlan = objectOf<ClosurePlan>({
  closeAt: isNumber,
  retention: keyOf(RETENTION_LABELS),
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

const isAccount = objectOf<Account>({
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

const isNotification = objectOf<Notification>({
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

/** Valide la structure d'un état relu (stockage, autre onglet) ; `null` s'il est invalide ou d'une autre version. */
export function parseState(raw: unknown): LifecycleState | null {
  return isLifecycleState(raw) ? raw : null
}

export function createMemoryStore(initial: LifecycleState): LifecycleStore {
  let state = initial
  const listeners = new Set<(state: LifecycleState) => void>()
  return {
    getState: () => state,
    setState: (next) => {
      state = next
      listeners.forEach((listener) => listener(state))
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

function readState(storage: Storage, fallback: () => LifecycleState): LifecycleState {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) {
    return fallback()
  }
  try {
    return parseState(JSON.parse(raw)) ?? fallback()
  } catch {
    return fallback()
  }
}

/** `localStorage` + `BroadcastChannel` ; un état absent, corrompu ou d'une autre version donne `fallback()`. */
export function createBrowserStore({ storage, channel, fallback }: BrowserStoreOptions): LifecycleStore {
  const memory = createMemoryStore(readState(storage, fallback))
  channel?.addEventListener('message', (event) => {
    const data: unknown = event.data
    if (isRecord(data) && data.type === STATE_CHANGED) {
      memory.setState(readState(storage, fallback))
    }
  })
  // Fonction liée : unicorn/require-post-message-target-origin confond
  // `BroadcastChannel#postMessage` (sans `targetOrigin`) avec `window.postMessage`.
  const broadcast = channel === null ? () => undefined : channel.postMessage.bind(channel)
  return {
    getState: memory.getState,
    subscribe: memory.subscribe,
    setState: (next) => {
      storage.setItem(STORAGE_KEY, JSON.stringify(next))
      memory.setState(next)
      broadcast({ type: STATE_CHANGED })
    },
  }
}
