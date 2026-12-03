import { afterEach, describe, expect, it, vi } from 'vitest'
import { ADMIN, NOW } from '../../test/lifecycle-fixtures.ts'
import { CHANNEL_NAME, STORAGE_KEY } from './config.ts'
import { createClient } from './create-client.ts'
import type { ClientEnvironment } from './create-client.ts'
import { seedState } from './seed.ts'
import type { MessageChannelLike } from './store.ts'

const ORIGIN = 'https://expedition.example'

function environment(health: () => Promise<Response>) {
  let count = 0
  const env = {
    baseUrl: ORIGIN,
    fetchFn: vi.fn<typeof fetch>(health),
    openEventSource: vi.fn<ClientEnvironment['openEventSource']>(() => ({ addEventListener: () => undefined, close: () => undefined })),
    storage: vi.fn<() => Storage>(() => localStorage),
    openChannel: vi.fn<(name: string) => MessageChannelLike>(() => ({
      postMessage: () => undefined,
      addEventListener: () => undefined,
      close: () => undefined,
    })),
    ids: { next: () => `id-${++count}` },
    realNow: () => NOW,
  } satisfies ClientEnvironment
  return env
}

describe('createClient', () => {
  afterEach(() => {
    localStorage.clear()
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
})
