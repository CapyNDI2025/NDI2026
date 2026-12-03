import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MockInstance } from 'vitest'
import { makeRequest, makeState } from '../../test/lifecycle-fixtures.ts'
import { ClientError, createHttpClient, parseSnapshot } from './client.ts'
import type { EventSourceLike, LifecycleClient, HttpClientOptions, LifecycleSnapshot } from './client.ts'

const SNAPSHOT: LifecycleSnapshot = { state: makeState(), now: 1_000 }
const BASE = 'http://api.test'

type Listener = (snapshot: LifecycleSnapshot) => void

type SnapshotListener = (event: MessageEvent<string>) => void

type Mutation = [string, (client: LifecycleClient) => Promise<unknown>]

const USER_MUTATIONS: Mutation[] = [
  ['dispatch', (client) => client.dispatch('demo-user', 'acc-1', { type: 'pause', reason: 'x' })],
  ['completeOnboarding', (client) => client.completeOnboarding('demo-user', 'acc-1', 'profile')],
  ['advanceClock', (client) => client.advanceClock('demo-user', 1)],
  ['resetClock', (client) => client.resetClock('demo-user')],
]

class FakeSource implements EventSourceLike {
  closed = false
  private listener: SnapshotListener | null = null
  private errorListener: (() => void) | null = null
  addEventListener(type: 'snapshot', listener: SnapshotListener): void
  addEventListener(type: 'error', listener: () => void): void
  addEventListener(type: 'snapshot' | 'error', listener: SnapshotListener | (() => void)): void {
    if (type === 'error') this.errorListener = listener as () => void
    else this.listener = listener as SnapshotListener
  }
  fail(): void {
    this.errorListener?.()
  }
  close(): void {
    this.closed = true
  }
  emit(data: string): void {
    this.listener?.(new MessageEvent('snapshot', { data }))
  }
}

function reply(status: number, body: unknown): Response {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
}

function setup(response: Response = reply(200, SNAPSHOT), extra: Partial<HttpClientOptions> = {}) {
  const fetchFn = vi.fn<typeof fetch>(() => Promise.resolve(response.clone()))
  const sources: FakeSource[] = []
  const openEventSource = vi.fn<(url: string) => EventSourceLike>(() => {
    const source = new FakeSource()
    sources.push(source)
    return source
  })
  return { client: createHttpClient({ baseUrl: BASE, fetchFn, openEventSource, ...extra }), fetchFn, openEventSource, sources }
}

let warn: MockInstance<typeof console.warn>

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})

afterEach(() => {
  warn.mockRestore()
})

function lastCall(fetchFn: ReturnType<typeof setup>['fetchFn']): { url: string; init: RequestInit } {
  const [url, init] = fetchFn.mock.calls.at(-1) ?? []
  return { url: String(url), init: init ?? {} }
}

describe('parseSnapshot', () => {
  it('accepts a valid snapshot', () => {
    expect(parseSnapshot(JSON.parse(JSON.stringify(SNAPSHOT)))).toEqual(SNAPSHOT)
  })

  it.each([
    ['null', null],
    ['a string', 'x'],
    ['a missing clock', { state: SNAPSHOT.state }],
    ['a non-numeric clock', { state: SNAPSHOT.state, now: '1' }],
    ['an invalid state', { state: { version: 2 }, now: 1 }],
  ])('rejects %s', (_label, raw) => {
    expect(parseSnapshot(raw)).toBeNull()
  })
})

describe('load', () => {
  it('GETs the state and returns the snapshot', async () => {
    const { client, fetchFn } = setup()
    await expect(client.load()).resolves.toEqual(SNAPSHOT)
    expect(lastCall(fetchFn)).toEqual({ url: `${BASE}/api/lifecycle/state`, init: { method: 'GET' } })
  })

  it('rejects an invalid snapshot with 502', async () => {
    const { client } = setup(reply(200, { state: null, now: 1 }))
    await expect(client.load()).rejects.toMatchObject({ status: 502, code: 'invalid_response' })
  })

  it('rejects an unreadable success body with 502', async () => {
    const { client } = setup(reply(200, 'not json'))
    await expect(client.load()).rejects.toMatchObject({ status: 502, code: 'invalid_response' })
  })

  it('maps an error body to a ClientError', async () => {
    const { client } = setup(reply(409, { error: 'invalid_transition' }))
    const failure = await client.load().catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(ClientError)
    expect(failure).toMatchObject({ status: 409, code: 'invalid_transition', name: 'ClientError' })
  })

  it.each([
    ['an unreadable body', 'oops'],
    ['a body without error', { message: 'x' }],
    ['a non-string error', { error: 12 }],
  ])('falls back to http_error on %s', async (_label, body) => {
    const { client } = setup(reply(500, body))
    await expect(client.load()).rejects.toMatchObject({ status: 500, code: 'http_error' })
  })
})

describe('network failure', () => {
  it.each([
    ['load', (client: LifecycleClient) => client.load()],
    ['a mutation', (client: LifecycleClient) => client.advanceClock('u', 1)],
  ])('maps a rejected fetch to network_error on %s, keeping the cause', async (_label, run) => {
    const { client, fetchFn } = setup()
    const cause = new TypeError('Failed to fetch')
    fetchFn.mockRejectedValue(cause)
    const failure = await run(client).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(ClientError)
    expect(failure).toMatchObject({ status: 0, code: 'network_error' })
    expect(failure).toHaveProperty('cause', cause)
  })
})

describe('mutations', () => {
  it('submits a request and returns the account id', async () => {
    const request = makeRequest()
    const { client, fetchFn } = setup(reply(201, { ...SNAPSHOT, accountId: 'acc-1' }))
    await expect(client.submitRequest(request)).resolves.toBe('acc-1')
    const { url, init } = lastCall(fetchFn)
    expect(url).toBe(`${BASE}/api/lifecycle/requests`)
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' })
    expect(JSON.parse(String(init.body))).toEqual({ request })
  })

  it('rejects a submission without account id', async () => {
    const { client } = setup(reply(201, SNAPSHOT))
    await expect(client.submitRequest(makeRequest())).rejects.toMatchObject({ status: 502 })
  })

  it('dispatches an event with the demo user and an encoded account id', async () => {
    const { client, fetchFn } = setup()
    await expect(client.dispatch('staff-lead', 'a/b c', { type: 'pause', reason: 'x' })).resolves.toBeUndefined()
    const { url, init } = lastCall(fetchFn)
    expect(url).toBe(`${BASE}/api/lifecycle/accounts/a%2Fb%20c/events`)
    expect(init.headers).toEqual({ 'Content-Type': 'application/json', 'X-Demo-User': 'staff-lead' })
    expect(JSON.parse(String(init.body))).toEqual({ event: { type: 'pause', reason: 'x' } })
  })

  it('completes an onboarding step', async () => {
    const { client, fetchFn } = setup()
    await client.completeOnboarding('acc-1', 'acc-1', 'profile')
    const { url, init } = lastCall(fetchFn)
    expect(url).toBe(`${BASE}/api/lifecycle/accounts/acc-1/onboarding`)
    expect(JSON.parse(String(init.body))).toEqual({ stepId: 'profile' })
  })

  it('advances and resets the clock', async () => {
    const { client, fetchFn } = setup()
    await client.advanceClock('staff-admin', 5_000)
    expect(JSON.parse(String(lastCall(fetchFn).init.body))).toEqual({ advanceMs: 5_000 })
    await client.resetClock('staff-admin')
    const { url, init } = lastCall(fetchFn)
    expect(url).toBe(`${BASE}/api/lifecycle/clock`)
    expect(JSON.parse(String(init.body))).toEqual({ reset: true })
  })

  it.each(USER_MUTATIONS)('sends the demo user header on %s', async (_label, run) => {
    const { client, fetchFn } = setup()
    await run(client)
    expect(lastCall(fetchFn).init.headers).toEqual({ 'Content-Type': 'application/json', 'X-Demo-User': 'demo-user' })
  })

  it.each<Mutation>([...USER_MUTATIONS, ['submitRequest', (client) => client.submitRequest(makeRequest())]])(
    'publishes the snapshot returned by %s without waiting for the stream',
    async (_label, run) => {
      const { client } = setup(reply(201, { ...SNAPSHOT, accountId: 'acc-1' }))
      const listener = vi.fn<Listener>()
      client.subscribe(listener)
      await run(client)
      expect(listener).toHaveBeenCalledExactlyOnceWith(SNAPSHOT)
    },
  )

  it('publishes nothing when a mutation answers without a snapshot', async () => {
    const { client } = setup(reply(200, { ok: true }))
    const listener = vi.fn<Listener>()
    client.subscribe(listener)
    await client.resetClock('demo-user')
    expect(listener).not.toHaveBeenCalled()
  })

  it('propagates server errors', async () => {
    const { client } = setup(reply(403, { error: 'forbidden' }))
    await expect(client.advanceClock('u', 1)).rejects.toMatchObject({ status: 403, code: 'forbidden' })
  })
})

describe('subscribe', () => {
  it('opens one shared source and notifies every listener', () => {
    const { client, openEventSource, sources } = setup()
    const first = vi.fn<(snapshot: LifecycleSnapshot) => void>()
    const second = vi.fn<(snapshot: LifecycleSnapshot) => void>()
    client.subscribe(first)
    client.subscribe(second)
    expect(openEventSource).toHaveBeenCalledTimes(1)
    expect(openEventSource).toHaveBeenCalledWith(`${BASE}/api/lifecycle/stream`)
    sources[0]?.emit(JSON.stringify(SNAPSHOT))
    expect(first).toHaveBeenCalledWith(SNAPSHOT)
    expect(second).toHaveBeenCalledWith(SNAPSHOT)
  })

  it.each([
    ['malformed JSON', '{broken', 'JSON invalide'],
    ['a snapshot refused by the schema', JSON.stringify({ state: null, now: 1 }), 'snapshot refusé par le schéma'],
  ])('ignores %s and warns about it', (_label, data, reason) => {
    const { client, sources } = setup()
    const listener = vi.fn<Listener>()
    client.subscribe(listener)
    sources[0]?.emit(data)
    expect(listener).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledExactlyOnceWith(`[lifecycle] message SSE ignoré : ${reason}`)
  })

  it('closes the source only when the last listener leaves', () => {
    const { client, sources } = setup()
    const off1 = client.subscribe(vi.fn<(snapshot: LifecycleSnapshot) => void>())
    const off2 = client.subscribe(vi.fn<(snapshot: LifecycleSnapshot) => void>())
    off1()
    expect(sources[0]?.closed).toBe(false)
    off2()
    expect(sources[0]?.closed).toBe(true)
    off2()
  })

  it('stops notifying a listener once unsubscribed', () => {
    const { client, sources } = setup()
    const gone = vi.fn<(snapshot: LifecycleSnapshot) => void>()
    const off = client.subscribe(gone)
    client.subscribe(vi.fn<(snapshot: LifecycleSnapshot) => void>())
    off()
    sources[0]?.emit(JSON.stringify(SNAPSHOT))
    expect(gone).not.toHaveBeenCalled()
  })

  it('reopens a fresh source after everyone left', () => {
    const { client, openEventSource } = setup()
    client.subscribe(vi.fn<(snapshot: LifecycleSnapshot) => void>())()
    client.subscribe(vi.fn<(snapshot: LifecycleSnapshot) => void>())
    expect(openEventSource).toHaveBeenCalledTimes(2)
  })

  it('keeps a listener subscribed twice independent', () => {
    const { client, sources } = setup()
    const listener = vi.fn<(snapshot: LifecycleSnapshot) => void>()
    const off = client.subscribe(listener)
    client.subscribe(listener)
    off()
    sources[0]?.emit(JSON.stringify(SNAPSHOT))
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('replays the last event snapshot to a late subscriber', () => {
    const { client, sources } = setup()
    client.subscribe(vi.fn<Listener>())
    sources[0]?.emit(JSON.stringify(SNAPSHOT))
    const late = vi.fn<Listener>()
    client.subscribe(late)
    expect(late).toHaveBeenCalledExactlyOnceWith(SNAPSHOT)
  })

  it('replays the snapshot fetched by load, and keeps ignoring invalid ones', async () => {
    const { client, sources } = setup()
    await client.load()
    const first = vi.fn<Listener>()
    client.subscribe(first)
    sources[0]?.emit('{broken')
    expect(first).toHaveBeenCalledExactlyOnceWith(SNAPSHOT)
  })
})

describe('reconnection', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('closes, waits, reopens and reloads after an error', async () => {
    vi.useFakeTimers()
    const { client, fetchFn, openEventSource, sources } = setup()
    const listener = vi.fn<Listener>()
    client.subscribe(listener)
    sources[0]?.fail()
    expect(sources[0]?.closed).toBe(true)
    await vi.advanceTimersByTimeAsync(1_999)
    expect(openEventSource).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(openEventSource).toHaveBeenCalledTimes(2)
    expect(lastCall(fetchFn).url).toBe(`${BASE}/api/lifecycle/state`)
    expect(listener).toHaveBeenCalledExactlyOnceWith(SNAPSHOT)
    sources[1]?.fail()
    expect(sources[1]?.closed).toBe(true)
  })

  it('honours a custom delay and survives a failed reload', async () => {
    vi.useFakeTimers()
    const { client, fetchFn, openEventSource, sources } = setup(undefined, { reconnectDelayMs: 50 })
    fetchFn.mockRejectedValue(new TypeError('offline'))
    const listener = vi.fn<Listener>()
    client.subscribe(listener)
    sources[0]?.fail()
    await vi.advanceTimersByTimeAsync(50)
    expect(openEventSource).toHaveBeenCalledTimes(2)
    sources[1]?.emit(JSON.stringify(SNAPSHOT))
    expect(listener).toHaveBeenCalledExactlyOnceWith(SNAPSHOT)
  })

  it('does not open a second source for a subscriber arriving during the wait', async () => {
    vi.useFakeTimers()
    const { client, openEventSource, sources } = setup()
    client.subscribe(vi.fn<Listener>())
    sources[0]?.fail()
    client.subscribe(vi.fn<Listener>())
    expect(openEventSource).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(openEventSource).toHaveBeenCalledTimes(2)
  })

  it('gives up when the last listener leaves during the wait', async () => {
    vi.useFakeTimers()
    const { client, fetchFn, openEventSource, sources } = setup()
    const off = client.subscribe(vi.fn<Listener>())
    sources[0]?.fail()
    off()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(openEventSource).toHaveBeenCalledTimes(1)
    expect(fetchFn).not.toHaveBeenCalled()
  })
})
