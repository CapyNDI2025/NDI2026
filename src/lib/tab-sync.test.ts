import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTabStore } from './tab-sync.ts'

interface SampleState {
  readonly count: number
}

const isSample = (value: unknown): value is SampleState =>
  Boolean(value && typeof value === 'object' && typeof (value as Record<string, unknown>).count === 'number')

describe('createTabStore', () => {
  afterEach(() => {
    window.localStorage.clear()
    vi.unstubAllGlobals()
  })

  it('loads fallback on missing or corrupt storage and persists valid values', () => {
    const store = createTabStore({
      storageKey: 'test-tab-store',
      channelName: 'test-tab-channel',
      isValid: isSample,
      fallback: () => ({ count: 0 }),
    })

    expect(store.load()).toEqual({ count: 0 })
    window.localStorage.setItem('test-tab-store', '{bad')
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    expect(store.load()).toEqual({ count: 0 })

    store.publish({ count: 7 })
    expect(store.load()).toEqual({ count: 7 })
  })

  it('syncs across tabs via BroadcastChannel and storage events', () => {
    const listeners: Array<(e: MessageEvent<unknown>) => void> = []
    const close = vi.fn<() => void>()
    const postMessage = vi.fn<(data: unknown) => void>()
    class FakeChannel {
      name: string
      constructor(name: string) {
        this.name = name
      }
      addEventListener = (_t: string, cb: (e: MessageEvent<unknown>) => void) => {
        listeners.push(cb)
      }
      postMessage = postMessage
      close = close
    }
    vi.stubGlobal('BroadcastChannel', FakeChannel)

    const store = createTabStore({
      storageKey: 'test-tab-store',
      channelName: 'test-tab-channel',
      isValid: isSample,
      fallback: () => ({ count: 0 }),
    })

    const onValue = vi.fn<(v: SampleState) => void>()
    const unsub = store.subscribe(onValue)

    store.publish({ count: 3 })
    expect(postMessage).toHaveBeenCalledWith({ count: 3 })

    listeners[0]?.({ data: { count: 4 } } as MessageEvent<unknown>)
    window.dispatchEvent(new StorageEvent('storage', { key: 'other', newValue: '{"count":9}' }))
    window.dispatchEvent(new StorageEvent('storage', { key: 'test-tab-store', newValue: '{"count":5}' }))
    expect(onValue).toHaveBeenCalledTimes(2)

    unsub()
    expect(close).toHaveBeenCalled()
  })
})
