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

  constructor(status: number, code: string, options?: ErrorOptions) {
    super(code, options)
    this.name = 'ClientError'
    this.status = status
    this.code = code
  }
}

export interface EventSourceLike {
  addEventListener(type: 'snapshot', listener: (event: MessageEvent<string>) => void): void
  addEventListener(type: 'error', listener: () => void): void
  close(): void
}

export interface HttpClientOptions {
  readonly baseUrl: string
  readonly fetchFn: typeof fetch
  readonly openEventSource: (url: string) => EventSourceLike
  /** Délai avant de rouvrir le flux après une erreur (2000 ms par défaut). */
  readonly reconnectDelayMs?: number
}

type UnknownRecord = Readonly<Record<string, unknown>>

const API = '/api/lifecycle'
const DEFAULT_RECONNECT_DELAY_MS = 2_000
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

type Listener = (snapshot: LifecycleSnapshot) => void

/**
 * Flux partagé : ouvert au premier abonné, fermé au départ du dernier, rouvert sur `error`.
 * Le dernier snapshot connu est rejoué à chaque nouvel abonné (le serveur ne diffuse qu'au changement).
 */
function createSharedStream(open: () => EventSourceLike, reload: () => Promise<LifecycleSnapshot>, delayMs: number) {
  const listeners = new Set<Listener>()
  let source: EventSourceLike | null = null
  let retry: ReturnType<typeof setTimeout> | undefined
  let latest: LifecycleSnapshot | null = null

  const publish = (snapshot: LifecycleSnapshot): void => {
    latest = snapshot
    listeners.forEach((listener) => listener(snapshot))
  }

  const connect = (): void => {
    const next = open()
    source = next
    next.addEventListener('snapshot', (event) => {
      const snapshot = parseMessage(event.data)
      if (snapshot) publish(snapshot)
    })
    next.addEventListener('error', () => {
      next.close()
      source = null
      retry = setTimeout(reconnect, delayMs)
    })
  }

  function reconnect(): void {
    retry = undefined
    connect()
    reload().then(publish, () => undefined)
  }

  return {
    subscribe(listener: Listener): () => void {
      const entry: Listener = (snapshot) => listener(snapshot)
      listeners.add(entry)
      if (latest) entry(latest)
      if (!source && !retry) connect()
      return () => {
        listeners.delete(entry)
        if (listeners.size === 0) {
          clearTimeout(retry)
          retry = undefined
          source?.close()
          source = null
        }
      }
    },
    publish,
    remember: (snapshot: LifecycleSnapshot): void => {
      latest = snapshot
    },
  }
}

/** Un message rejeté est signalé par son seul motif : l'état contient des e-mails. */
function rejectMessage(reason: string): null {
  console.warn(`[lifecycle] message SSE ignoré : ${reason}`)
  return null
}

function parseMessage(data: string): LifecycleSnapshot | null {
  let raw: unknown
  try {
    raw = JSON.parse(data)
  } catch {
    return rejectMessage('JSON invalide')
  }
  return parseSnapshot(raw) ?? rejectMessage('snapshot refusé par le schéma')
}

const account = (accountId: string, action: string): string => `/accounts/${encodeURIComponent(accountId)}/${action}`

export function createHttpClient(options: HttpClientOptions): LifecycleClient {
  const { baseUrl, fetchFn, openEventSource, reconnectDelayMs = DEFAULT_RECONNECT_DELAY_MS } = options

  async function call(path: string, init: RequestInit): Promise<unknown> {
    const response = await fetchFn(`${baseUrl}${API}${path}`, init).catch((cause: unknown) => {
      throw new ClientError(0, 'network_error', { cause })
    })
    const body = await readJson(response)
    if (!response.ok) throw new ClientError(response.status, errorCode(body))
    if (body === null) throw invalidResponse()
    return body
  }

  /** Une mutation réussie renvoie l'état frais : il est publié sans attendre le flux SSE, peut-être coupé. */
  async function post(path: string, body: unknown, userId?: string): Promise<unknown> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (userId !== undefined) headers[DEMO_USER_HEADER] = userId
    const response = await call(path, { method: 'POST', headers, body: JSON.stringify(body) })
    const snapshot = parseSnapshot(response)
    if (snapshot) stream.publish(snapshot)
    return response
  }

  const send = async (path: string, body: unknown, userId: string): Promise<void> => {
    await post(path, body, userId)
  }

  const load = async (): Promise<LifecycleSnapshot> => {
    const snapshot = snapshotOrThrow(await call('/state', { method: 'GET' }))
    stream.remember(snapshot)
    return snapshot
  }
  const stream = createSharedStream(() => openEventSource(`${baseUrl}${API}/stream`), load, reconnectDelayMs)

  return {
    load,
    subscribe: stream.subscribe,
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
