/**
 * Client HTTP du cycle de vie des comptes : REST pour les actions, Server-Sent Events pour le temps réel.
 * Tout est injecté (`fetchFn`, `openEventSource`) : aucun global, aucun réseau dans les tests.
 */
import { parseState } from './state-schema.ts'
import type { AccessRequest, LifecycleEvent, LifecycleState, OnboardingStepId } from './types.ts'

export interface LifecycleSnapshot {
  readonly state: LifecycleState
  readonly now: number
}

export interface LifecycleClient {
  readonly load: () => Promise<LifecycleSnapshot>
  readonly subscribe: (listener: (snapshot: LifecycleSnapshot) => void) => () => void
  readonly submitRequest: (request: AccessRequest) => Promise<string>
  readonly dispatch: (userId: string, accountId: string, event: LifecycleEvent) => Promise<void>
  readonly completeOnboarding: (userId: string, accountId: string, stepId: OnboardingStepId) => Promise<void>
  readonly advanceClock: (userId: string, ms: number) => Promise<void>
  readonly resetClock: (userId: string) => Promise<void>
}

export class ClientError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string) {
    super(code)
    this.name = 'ClientError'
    this.status = status
    this.code = code
  }
}

export interface EventSourceLike {
  addEventListener(type: 'snapshot', listener: (event: MessageEvent<string>) => void): void
  close(): void
}

export interface HttpClientOptions {
  readonly baseUrl: string
  readonly fetchFn: typeof fetch
  readonly openEventSource: (url: string) => EventSourceLike
}

type UnknownRecord = Readonly<Record<string, unknown>>

const API = '/api/lifecycle'
const DEMO_USER_HEADER = 'X-Demo-User'

const isRecord = (value: unknown): value is UnknownRecord => typeof value === 'object' && value !== null

export function parseSnapshot(raw: unknown): LifecycleSnapshot | null {
  if (!isRecord(raw) || !Number.isFinite(raw.now)) return null
  const state = parseState(raw.state)
  return state && typeof raw.now === 'number' ? { state, now: raw.now } : null
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

function errorCode(body: unknown): string {
  return isRecord(body) && typeof body.error === 'string' ? body.error : 'http_error'
}

const invalidResponse = (): ClientError => new ClientError(502, 'invalid_response')

function snapshotOrThrow(body: unknown): LifecycleSnapshot {
  const snapshot = parseSnapshot(body)
  if (!snapshot) throw invalidResponse()
  return snapshot
}

/** Ouvre un seul flux partagé : au premier abonné, fermé au départ du dernier. */
function createSharedStream(open: () => EventSourceLike): LifecycleClient['subscribe'] {
  const listeners = new Set<(snapshot: LifecycleSnapshot) => void>()
  let source: EventSourceLike | null = null

  const onMessage = (event: MessageEvent<string>): void => {
    const snapshot = parseMessage(event.data)
    if (snapshot) listeners.forEach((listener) => listener(snapshot))
  }

  return (listener) => {
    const entry = (snapshot: LifecycleSnapshot): void => listener(snapshot)
    listeners.add(entry)
    if (!source) {
      source = open()
      source.addEventListener('snapshot', onMessage)
    }
    return () => {
      listeners.delete(entry)
      if (listeners.size === 0) {
        source?.close()
        source = null
      }
    }
  }
}

function parseMessage(data: string): LifecycleSnapshot | null {
  try {
    return parseSnapshot(JSON.parse(data))
  } catch {
    return null
  }
}

const account = (accountId: string, action: string): string => `/accounts/${encodeURIComponent(accountId)}/${action}`

export function createHttpClient(options: HttpClientOptions): LifecycleClient {
  const { baseUrl, fetchFn, openEventSource } = options

  async function call(path: string, init: RequestInit): Promise<unknown> {
    const response = await fetchFn(`${baseUrl}${API}${path}`, init)
    const body = await readJson(response)
    if (!response.ok) throw new ClientError(response.status, errorCode(body))
    if (body === null) throw invalidResponse()
    return body
  }

  function post(path: string, body: unknown, userId?: string): Promise<unknown> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (userId !== undefined) headers[DEMO_USER_HEADER] = userId
    return call(path, { method: 'POST', headers, body: JSON.stringify(body) })
  }

  const send = async (path: string, body: unknown, userId: string): Promise<void> => {
    await post(path, body, userId)
  }

  return {
    load: async () => snapshotOrThrow(await call('/state', { method: 'GET' })),
    subscribe: createSharedStream(() => openEventSource(`${baseUrl}${API}/stream`)),
    submitRequest: async (request) => {
      const body = await post('/requests', { request })
      if (!isRecord(body) || typeof body.accountId !== 'string') throw invalidResponse()
      return body.accountId
    },
    dispatch: (userId, accountId, event) => send(account(accountId, 'events'), { event }, userId),
    completeOnboarding: (userId, accountId, stepId) => send(account(accountId, 'onboarding'), { stepId }, userId),
    advanceClock: (userId, ms) => send('/clock', { advanceMs: ms }, userId),
    resetClock: (userId) => send('/clock', { reset: true }, userId),
  }
}
