import { beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { ADMIN, makeAccount, makeState, NOW } from '../../test/lifecycle-fixtures.ts'
import { STORAGE_KEY } from './config.ts'
import { createBrowserStore, createMemoryStore, parseState, type MessageChannelLike } from './store.ts'
import type { LifecycleState, Notification } from './types.ts'

const SCHEDULED = makeAccount({
  id: 'account-2',
  status: 'closure_scheduled',
  login: 'lea.martin',
  closure: { closeAt: NOW + 1, retention: 'extended', reminderSentAt: null },
  onboardingDone: ['profile'],
  history: [{ id: 'entry-2', at: NOW, actorId: 'staff-admin', from: 'active', to: 'closure_scheduled', note: null }],
})

const NOTIFICATION: Notification = {
  id: 'n-1',
  at: NOW,
  kind: 'closure_scheduled',
  accountId: 'account-2',
  to: ['account-2'],
  subject: 'Sujet',
  lines: ['Ligne'],
}

const FULL_STATE = makeState({
  accounts: [makeAccount(), SCHEDULED],
  notifications: [NOTIFICATION],
  clockOffsetMs: 3_600_000,
})

const SEED = makeState()
const NEXT = makeState({ clockOffsetMs: 42 })

function withStaffMember(overrides: Record<string, unknown>): unknown {
  return { ...FULL_STATE, staff: [{ ...ADMIN, ...overrides }] }
}

function withNotification(overrides: Record<string, unknown>): unknown {
  return { ...FULL_STATE, notifications: [{ ...NOTIFICATION, ...overrides }] }
}

function withAccount(overrides: Record<string, unknown>): unknown {
  return { ...FULL_STATE, accounts: [{ ...SCHEDULED, ...overrides }] }
}

function withRequest(overrides: Record<string, unknown>): unknown {
  return withAccount({ request: { ...SCHEDULED.request, ...overrides } })
}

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

describe('parseState', () => {
  it('accepts a complete valid state', () => {
    expect(parseState(FULL_STATE)).toEqual(FULL_STATE)
  })

  it('accepts a state that went through JSON', () => {
    expect(parseState(JSON.parse(JSON.stringify(FULL_STATE)))).toEqual(FULL_STATE)
  })

  it.each<[string, unknown]>([
    ['null', null],
    ['a string', 'state'],
    ['an array', []],
    ['version 2', { ...FULL_STATE, version: 2 }],
    ['a missing version', { ...FULL_STATE, version: undefined }],
    ['a non-array staff', { ...FULL_STATE, staff: {} }],
    ['an unknown staff role', withStaffMember({ role: 'member' })],
    ['a missing staff e-mail', withStaffMember({ email: undefined })],
    ['a non-finite clock offset', { ...FULL_STATE, clockOffsetMs: Number.NaN }],
    ['an unknown notification kind', withNotification({ kind: 'spam' })],
    ['a non-string recipient', withNotification({ to: [1] })],
    ['an unknown account status', withAccount({ status: 'archived' })],
    ['a missing account id', withAccount({ id: undefined })],
    ['a numeric login', withAccount({ login: 7 })],
    ['an unknown retention', withAccount({ closure: { ...SCHEDULED.closure, retention: 'forever' } })],
    ['a string reminder date', withAccount({ closure: { ...SCHEDULED.closure, reminderSentAt: 'hier' } })],
    ['an unknown onboarding step', withAccount({ onboardingDone: ['sleep'] })],
    ['a history entry with an unknown origin', withAccount({ history: [{ ...SCHEDULED.history[0], from: 'lost' }] })],
    ['a history entry with a numeric note', withAccount({ history: [{ ...SCHEDULED.history[0], note: 3 }] })],
    ['an unknown expedition role', withRequest({ expeditionRole: 'tourist' })],
    ['an unknown equipment', withRequest({ equipment: ['jetpack'] })],
    ['a missing motivation', withRequest({ motivation: undefined })],
  ])('rejects %s', (_label, raw) => {
    expect(parseState(raw)).toBeNull()
  })
})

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
  const fallback = vi.fn<() => LifecycleState>()

  beforeEach(() => {
    storage = createMemoryStorage()
    fallback.mockReturnValue(SEED)
  })

  function openStore(channel: MessageChannelLike | null = null) {
    return createBrowserStore({ storage, channel, fallback })
  }

  it('accepts a real BroadcastChannel as its channel', () => {
    expectTypeOf<BroadcastChannel>().toExtend<MessageChannelLike>()
  })

  it('reads a valid stored state without calling the fallback', () => {
    storage.setItem(STORAGE_KEY, JSON.stringify(FULL_STATE))

    const store = openStore()

    expect(store.getState()).toEqual(FULL_STATE)
    expect(store.getState()).toBe(store.getState())
    expect(fallback).not.toHaveBeenCalled()
  })

  it.each([
    ['absent', null],
    ['corrupted JSON', '{"version": 1,'],
    ['from an older version', JSON.stringify({ ...FULL_STATE, version: 0 })],
  ])('falls back to the demo state when storage is %s', (_label, stored) => {
    if (stored !== null) {
      storage.setItem(STORAGE_KEY, stored)
    }

    expect(openStore().getState()).toBe(SEED)
    expect(fallback).toHaveBeenCalledOnce()
  })

  it('persists, notifies and broadcasts every new state', () => {
    const { channel } = createFakeChannel()
    const store = openStore(channel)
    const listener = vi.fn<(state: LifecycleState) => void>()
    store.subscribe(listener)

    store.setState(NEXT)

    expect(parseState(JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null'))).toEqual(NEXT)
    expect(store.getState()).toBe(NEXT)
    expect(listener).toHaveBeenCalledExactlyOnceWith(NEXT)
    expect(channel.postMessage).toHaveBeenCalledExactlyOnceWith({ type: 'state-changed' })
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
