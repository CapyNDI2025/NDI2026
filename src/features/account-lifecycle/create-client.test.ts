import { afterEach, describe, expect, it, vi } from 'vitest'
import { ADMIN, NOW, makeAccount, makeState } from '../../test/lifecycle-fixtures.ts'
import { CHANNEL_NAME, STORAGE_KEY } from './config.ts'
import { connectBrowserClient, createClient } from './create-client.ts'
import type { ClientEnvironment } from './create-client.ts'
import { seedState } from './seed.ts'
import type { MessageChannelLike } from './store.ts'

const ORIGIN = 'https://expedition.example'
const HEALTHY = () => Promise.resolve(Response.json({ status: 'ok' }))
const OFFLINE = () => Promise.reject(new TypeError('Failed to fetch'))

/** Flux SSE ou canal entre onglets, inerte. */
const inertPort = () => ({ postMessage: () => undefined, addEventListener: () => undefined, close: () => undefined })

/** Remplace un constructeur du navigateur (`new X(url)`) par un espion qui renvoie un port inerte. */
function stubConstructor(name: 'EventSource' | 'BroadcastChannel') {
  const constructor = vi.fn<(url: string) => MessageChannelLike>(function construct() {
    return inertPort()
  })
  vi.stubGlobal(name, constructor)
  return constructor
}

function environment(health: () => Promise<Response>, overrides: Partial<Pick<ClientEnvironment, 'storage' | 'openChannel'>> = {}) {
  let count = 0
  const env = {
    baseUrl: ORIGIN,
    fetchFn: vi.fn<typeof fetch>(health),
    openEventSource: vi.fn<ClientEnvironment['openEventSource']>(inertPort),
    storage: vi.fn<() => Storage>(overrides.storage ?? (() => localStorage)),
    openChannel: vi.fn<(name: string) => MessageChannelLike>(overrides.openChannel ?? inertPort),
    ids: { next: () => `id-${++count}` },
    realNow: () => NOW,
  } satisfies ClientEnvironment
  return env
}

const unavailable = (message: string) => () => {
  throw new Error(message)
}
const storageWith = (methods: Partial<Storage>) => () => ({ getItem: () => null, setItem: () => undefined, removeItem: () => undefined, ...methods }) as unknown as Storage
const noChannel = unavailable('BroadcastChannel is not defined')

describe('createClient', () => {
  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('talks to the server API and its event stream when /api/health answers ok', async () => {
    const env = environment(HEALTHY)
    const client = await createClient(env)

    const unsubscribe = client.subscribe(() => undefined)
    unsubscribe()
    expect(env.fetchFn).toHaveBeenCalledWith(`${ORIGIN}/api/health`, expect.anything())
    expect(env.openEventSource).toHaveBeenCalledWith(`${ORIGIN}/api/lifecycle/stream`)
    expect(env.storage).not.toHaveBeenCalled()
    expect(env.openChannel).not.toHaveBeenCalled()
  })

  it('falls back to the seeded in-browser demo, shared between tabs, without backend', async () => {
    const postMessage = vi.fn<MessageChannelLike['postMessage']>()
    const env = environment(OFFLINE, { openChannel: () => ({ ...inertPort(), postMessage }) })
    const client = await createClient(env)

    const { state, now } = await client.load()
    expect(now).toBe(NOW)
    expect(state.staff).toEqual(seedState(NOW).staff)
    expect(state.accounts.map((account) => account.id)).toEqual(seedState(NOW).accounts.map((account) => account.id))
    expect(state.notifications.length).toBeGreaterThan(0)
    expect(env.openChannel).toHaveBeenCalledWith(CHANNEL_NAME)

    await client.resetClock(ADMIN.id)
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull()
    expect(localStorage.getItem(`${STORAGE_KEY}:probe`)).toBeNull()
    expect(postMessage).toHaveBeenCalledWith({ type: 'state-changed' })
  })

  it('resets the local demo: the seed replaces the stored rehearsal state and the other tabs are told', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(makeState({ accounts: [makeAccount({ id: 'rehearsal' })] })))
    const postMessage = vi.fn<MessageChannelLike['postMessage']>()
    const client = await createClient(environment(OFFLINE, { openChannel: () => ({ ...inertPort(), postMessage }) }))

    await client.resetDemo(ADMIN.id)

    const { state } = await client.load()
    expect(state.accounts.map(({ id }) => id)).toEqual(seedState(NOW).accounts.map(({ id }) => id))
    expect(JSON.parse(String(localStorage.getItem(STORAGE_KEY)))).toEqual(state)
    expect(postMessage).toHaveBeenCalledExactlyOnceWith({ type: 'state-changed' })
  })

  it.each([
    ['without BroadcastChannel', { openChannel: noChannel }, true],
    ['when localStorage access throws', { storage: unavailable('SecurityError') }, false],
    ['when the first getItem throws', { storage: storageWith({ getItem: unavailable('denied') }) }, false],
    ['when setItem throws (quota exceeded)', { storage: storageWith({ setItem: unavailable('QuotaExceededError') }) }, false],
    ['without storage nor channel', { storage: unavailable('SecurityError'), openChannel: noChannel }, false],
  ] as const)('keeps the demo working in memory, never persisting, %s', async (_label, overrides, channelOpened) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const env = environment(OFFLINE, overrides)
    const client = await createClient(env)

    const { state } = await client.load()
    expect(state.accounts.length).toBeGreaterThan(0)
    await client.resetClock(ADMIN.id)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(env.openChannel).toHaveBeenCalledTimes(channelOpened ? 1 : 0)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})

describe('connectBrowserClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('follows the event stream of the API served with the page when it answers', async () => {
    const fetchFn = vi.fn<typeof fetch>(HEALTHY)
    vi.stubGlobal('fetch', fetchFn)
    const eventSource = stubConstructor('EventSource')

    const client = await connectBrowserClient()
    client.subscribe(() => undefined)()

    expect(fetchFn).toHaveBeenCalledWith(`${window.location.origin}/api/health`, expect.anything())
    expect(eventSource).toHaveBeenCalledWith(`${window.location.origin}/api/lifecycle/stream`)
  })

  it('runs the demo in localStorage, shared between tabs, with hex identifiers, without backend', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(OFFLINE))
    const channel = stubConstructor('BroadcastChannel')

    const client = await connectBrowserClient()
    const { state } = await client.load()
    await client.resetClock(ADMIN.id)

    expect(channel).toHaveBeenCalledWith(CHANNEL_NAME)
    expect(state.notifications.map((notification) => notification.id)).toContainEqual(expect.stringMatching(/^[0-9a-f]{32}$/))
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull()
  })
})
