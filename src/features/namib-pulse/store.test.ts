import { afterEach, describe, expect, it, vi } from 'vitest'
import { createInitialPulseState } from './defaults.ts'
import type { NamibPulseState } from './types.ts'
import { PULSE_CHANNEL, PULSE_STORAGE_KEY, loadPulseState, publishPulseState, subscribePulseSync } from './store.ts'

describe('namib-pulse store', () => {
  afterEach(() => {
    window.localStorage.clear()
    vi.unstubAllGlobals()
  })

  it('loads defaults when storage is empty, corrupt or invalid', () => {
    expect(loadPulseState().watch.bpm).toBe(74)

    window.localStorage.setItem(PULSE_STORAGE_KEY, '{bad')
    expect(loadPulseState().watch.bpm).toBe(74)

    window.localStorage.setItem(PULSE_STORAGE_KEY, JSON.stringify({ wrong: 1 }))
    expect(loadPulseState().watch.bpm).toBe(74)
  })

  it('persists and reloads state, and tolerates storage errors', () => {
    const state = { ...createInitialPulseState('2026-12-03T12:00:00.000Z'), dayNumber: 50 }
    publishPulseState(state)
    expect(loadPulseState().dayNumber).toBe(50)

    const postMessage = vi.fn<(data: unknown) => void>()
    const close = vi.fn<() => void>()
    class MockChannel {
      name: string
      constructor(name: string) {
        this.name = name
      }
      postMessage = postMessage
      close = close
      addEventListener = vi.fn<() => void>()
    }
    vi.stubGlobal('BroadcastChannel', MockChannel)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Quota full')
    })
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    publishPulseState(state)
    expect(postMessage).toHaveBeenCalledWith(state)
    expect(close).toHaveBeenCalled()
  })

  it('syncs via BroadcastChannel and storage events and unsubscribes cleanly', () => {
    const handlers: Array<(e: MessageEvent<unknown>) => void> = []
    const close = vi.fn<() => void>()
    class MockChannel {
      name: string
      constructor(name: string) {
        this.name = name
      }
      addEventListener = (_t: string, cb: (e: MessageEvent<unknown>) => void) => {
        handlers.push(cb)
      }
      postMessage = vi.fn<(data: unknown) => void>()
      close = close
    }
    vi.stubGlobal('BroadcastChannel', MockChannel)
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    const onState = vi.fn<(s: NamibPulseState) => void>()
    const unsub = subscribePulseSync(onState)
    const state = createInitialPulseState('2026-12-03T12:00:00.000Z')

    handlers[0]?.({ data: null } as MessageEvent<unknown>)
    handlers[0]?.({ data: state } as MessageEvent<unknown>)
    expect(onState).toHaveBeenCalledTimes(1)

    window.dispatchEvent(new StorageEvent('storage', { key: 'other', newValue: '{}' }))
    window.dispatchEvent(new StorageEvent('storage', { key: PULSE_STORAGE_KEY, newValue: '{bad' }))
    window.dispatchEvent(new StorageEvent('storage', { key: PULSE_STORAGE_KEY, newValue: JSON.stringify(state) }))
    expect(onState).toHaveBeenCalledTimes(2)
    expect(PULSE_CHANNEL).toBe('namib-pulse-sync')

    unsub()
    expect(close).toHaveBeenCalled()
  })
})
