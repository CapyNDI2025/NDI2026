import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import type { MockInstance } from 'vitest'
import { makeState } from '../../test/lifecycle-fixtures.ts'
import { STORAGE_KEY } from './config.ts'
import { CORRUPT_KEY, createBrowserStore, createMemoryStore, type MessageChannelLike } from './store.ts'
import type { LifecycleState } from './types.ts'

const SEED = makeState()
const STORED = makeState({ clockOffsetMs: 3_600_000 })
const NEXT = makeState({ clockOffsetMs: 42 })

const unreadable = (reason: string): string =>
  `[lifecycle] état local illisible (${reason}) : remplacé par l'état de démonstration`

function createMemoryStorage(): Storage {
  const items = new Map<string, string>()
  return {
    get length() {
      return items.size
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => {
      items.delete(key)
    },
    setItem: (key, value) => {
      items.set(key, value)
    },
  }
}

/** Canal factice : comme `BroadcastChannel`, il ne livre jamais un message à son émetteur. */
function createFakeChannel() {
  const listeners: ((event: MessageEvent) => void)[] = []
  const channel = {
    postMessage: vi.fn<(message: unknown) => void>(),
    addEventListener: (_type: 'message', listener: (event: MessageEvent) => void) => {
      listeners.push(listener)
    },
    close: vi.fn<() => void>(),
  } satisfies MessageChannelLike
  const receive = (data: unknown) => {
    listeners.forEach((listener) => listener(new MessageEvent('message', { data })))
  }
  return { channel, receive }
}

describe('createMemoryStore', () => {
  it('returns the initial state, then the latest one, and notifies subscribers', () => {
    const store = createMemoryStore(SEED)
    const listener = vi.fn<(state: LifecycleState) => void>()
    store.subscribe(listener)

    expect(store.getState()).toBe(SEED)
    store.setState(NEXT)

    expect(store.getState()).toBe(NEXT)
    expect(listener).toHaveBeenCalledExactlyOnceWith(NEXT)
  })

  it('stops notifying a listener after it unsubscribes', () => {
    const store = createMemoryStore(SEED)
    const kept = vi.fn<(state: LifecycleState) => void>()
    const dropped = vi.fn<(state: LifecycleState) => void>()
    store.subscribe(kept)
    const unsubscribe = store.subscribe(dropped)

    unsubscribe()
    store.setState(NEXT)

    expect(kept).toHaveBeenCalledOnce()
    expect(dropped).not.toHaveBeenCalled()
  })
})

describe('createBrowserStore', () => {
  let storage: Storage
  let warn: MockInstance<typeof console.warn>
  const fallback = vi.fn<() => LifecycleState>()

  beforeEach(() => {
    storage = createMemoryStorage()
    fallback.mockReturnValue(SEED)
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    warn.mockRestore()
  })

  function openStore(channel: MessageChannelLike | null = null) {
    return createBrowserStore({ storage, channel, fallback })
  }

  it('accepts a real BroadcastChannel as its channel', () => {
    expectTypeOf<BroadcastChannel>().toExtend<MessageChannelLike>()
  })

  it('reads a valid stored state without calling the fallback', () => {
    storage.setItem(STORAGE_KEY, JSON.stringify(STORED))

    const store = openStore()

    expect(store.getState()).toEqual(STORED)
    expect(store.getState()).toBe(store.getState())
    expect(fallback).not.toHaveBeenCalled()
  })

  it.each([
    ['absent', null, []],
    ['corrupted JSON', '{"version": 1,', [unreadable('JSON invalide')]],
    ['from an older version', JSON.stringify({ ...STORED, version: 0 }), [unreadable('schéma refusé')]],
  ])('falls back to the demo state when storage is %s, and sets an unreadable value aside', (_label, stored, logs) => {
    if (stored !== null) {
      storage.setItem(STORAGE_KEY, stored)
    }

    const store = openStore()
    expect(store.getState()).toBe(SEED)
    expect(fallback).toHaveBeenCalledOnce()
    store.setState(NEXT)
    expect(storage.getItem(CORRUPT_KEY)).toBe(stored)
    expect(warn.mock.calls.flat()).toEqual(logs)
  })

  it('keeps an older copy of an unreadable state', () => {
    storage.setItem(CORRUPT_KEY, 'older')
    storage.setItem(STORAGE_KEY, '{broken')

    expect(openStore().getState()).toBe(SEED)
    expect(storage.getItem(CORRUPT_KEY)).toBe('older')
  })

  it('still opens, and warns, when the unreadable state cannot be copied', () => {
    storage.setItem(STORAGE_KEY, '{broken')
    const failure = new DOMException('quota', 'QuotaExceededError')
    vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw failure
    })

    expect(openStore().getState()).toBe(SEED)
    expect(warn).toHaveBeenLastCalledWith("[lifecycle] copie de l'état illisible impossible", failure)
  })

  it('persists, notifies and broadcasts every new state', () => {
    const { channel } = createFakeChannel()
    const store = openStore(channel)
    const listener = vi.fn<(state: LifecycleState) => void>()
    store.subscribe(listener)

    store.setState(NEXT)

    expect(JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null')).toEqual(NEXT)
    expect(store.getState()).toBe(NEXT)
    expect(listener).toHaveBeenCalledExactlyOnceWith(NEXT)
    expect(channel.postMessage).toHaveBeenCalledExactlyOnceWith({ type: 'state-changed' })
  })

  it('keeps the new state and warns when the broadcast fails', () => {
    const { channel } = createFakeChannel()
    const failure = new DOMException('closed', 'InvalidStateError')
    channel.postMessage.mockImplementation(() => {
      throw failure
    })
    const store = openStore(channel)

    expect(() => store.setState(NEXT)).not.toThrow()

    expect(store.getState()).toBe(NEXT)
    expect(JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null')).toEqual(NEXT)
    expect(warn).toHaveBeenCalledExactlyOnceWith('[lifecycle] diffusion aux autres onglets impossible', failure)
  })

  it('works without a channel', () => {
    const store = openStore()

    store.setState(NEXT)

    expect(openStore().getState()).toEqual(NEXT)
  })

  it('re-reads storage and notifies subscribers when another tab broadcasts a change', () => {
    const { channel, receive } = createFakeChannel()
    const store = openStore(channel)
    const listener = vi.fn<(state: LifecycleState) => void>()
    store.subscribe(listener)
    openStore().setState(NEXT)

    receive({ type: 'state-changed' })

    expect(store.getState()).toEqual(NEXT)
    expect(listener).toHaveBeenCalledExactlyOnceWith(NEXT)
    expect(channel.postMessage).not.toHaveBeenCalled()
  })

  it.each<[string, unknown]>([
    ['another type', { type: 'ping' }],
    ['a bare string', 'state-changed'],
    ['null', null],
  ])('ignores a message with %s', (_label, data) => {
    const { channel, receive } = createFakeChannel()
    const store = openStore(channel)
    const listener = vi.fn<(state: LifecycleState) => void>()
    store.subscribe(listener)
    const getItem = vi.spyOn(storage, 'getItem')

    receive(data)

    expect(getItem).not.toHaveBeenCalled()
    expect(listener).not.toHaveBeenCalled()
    expect(store.getState()).toBe(SEED)
  })
})
