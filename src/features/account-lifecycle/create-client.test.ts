import { afterEach, describe, expect, it, vi } from 'vitest'
import { ADMIN, NOW } from '../../test/lifecycle-fixtures.ts'
import { CHANNEL_NAME, STORAGE_KEY } from './config.ts'
import { createClient } from './create-client.ts'
import type { ClientEnvironment } from './create-client.ts'
import { seedState } from './seed.ts'
import type { MessageChannelLike } from './store.ts'

const ORIGIN = 'https://expedition.example'

function environment(health: () => Promise<Response>, overrides: Partial<Pick<ClientEnvironment, 'storage' | 'openChannel'>> = {}) {
  let count = 0
  const env = {
    baseUrl: ORIGIN,
    fetchFn: vi.fn<typeof fetch>(health),
    openEventSource: vi.fn<ClientEnvironment['openEventSource']>(() => ({ addEventListener: () => undefined, close: () => undefined })),
    storage: vi.fn<() => Storage>(overrides.storage ?? (() => localStorage)),
    openChannel: vi.fn<(name: string) => MessageChannelLike>(
      overrides.openChannel ?? (() => ({ postMessage: () => undefined, addEventListener: () => undefined, close: () => undefined })),
    ),
    ids: { next: () => `id-${++count}` },
    realNow: () => NOW,
  } satisfies ClientEnvironment
  return env
}

const unavailable = (message: string) => () => {
  throw new Error(message)
}
const brokenStorage = { getItem: unavailable('denied') } as unknown as Storage
const noChannel = unavailable('BroadcastChannel is not defined')
const noStorage = unavailable('SecurityError')

describe('createClient', () => {
  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('talks to the server API and its event stream when /api/health answers ok', async () => {
    const env = environment(() => Promise.resolve(Response.json({ status: 'ok' })))
    const client = await createClient(env)

    const unsubscribe = client.subscribe(() => undefined)
    unsubscribe()
    expect(env.fetchFn).toHaveBeenCalledWith(`${ORIGIN}/api/health`, expect.anything())
    expect(env.openEventSource).toHaveBeenCalledWith(`${ORIGIN}/api/lifecycle/stream`)
    expect(env.storage).not.toHaveBeenCalled()
    expect(env.openChannel).not.toHaveBeenCalled()
  })

  it('falls back to the seeded in-browser demo, shared between tabs, without backend', async () => {
    const env = environment(() => Promise.reject(new TypeError('Failed to fetch')))
    const client = await createClient(env)

    const { state, now } = await client.load()
    expect(now).toBe(NOW)
    expect(state.staff).toEqual(seedState(NOW).staff)
    expect(state.accounts.map((account) => account.id)).toEqual(seedState(NOW).accounts.map((account) => account.id))
    expect(state.notifications.length).toBeGreaterThan(0)
    expect(env.openChannel).toHaveBeenCalledWith(CHANNEL_NAME)

    await client.resetClock(ADMIN.id)
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull()
  })

  it.each([
    ['without BroadcastChannel', { openChannel: noChannel }, 1, true],
    ['when localStorage access throws', { storage: noStorage }, 1, false],
    ['when the first getItem throws', { storage: () => brokenStorage }, 1, false],
    ['without storage nor channel', { storage: noStorage, openChannel: noChannel }, 1, false],
  ] as const)('keeps the demo working %s', async (_label, overrides, warnings, persisted) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const env = environment(() => Promise.reject(new TypeError('Failed to fetch')), overrides)
    const client = await createClient(env)

    const { state } = await client.load()
    expect(state.accounts.length).toBeGreaterThan(0)
    await client.resetClock(ADMIN.id)
    expect(warn).toHaveBeenCalledTimes(warnings)
    expect(localStorage.getItem(STORAGE_KEY) !== null).toBe(persisted)
  })
})
