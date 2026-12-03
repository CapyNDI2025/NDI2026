import { afterEach, describe, expect, it, vi } from 'vitest'
import { createInitialMissionState } from './defaults.ts'
import type { NamibMissionState } from './types.ts'
import { CHANNEL_NAME, STORAGE_KEY, loadMissionState, publishMissionState, subscribeMissionSync } from './sync.ts'

describe('namib-flow sync', () => {
  afterEach(() => {
    window.localStorage.clear()
    vi.unstubAllGlobals()
  })

  it('loads default state when storage is empty, invalid JSON or malformed', () => {
    expect(loadMissionState().dayNumber).toBe(47)

    window.localStorage.setItem(STORAGE_KEY, '{broken-json')
    expect(loadMissionState().currentCard).toBe('health-check')

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ wrong: true }))
    expect(loadMissionState().currentCard).toBe('health-check')
  })

  it('persists and reloads valid mission state', () => {
    const state = { ...createInitialMissionState('2026-12-03T12:00:00.000Z'), dayNumber: 48 }
    publishMissionState(state)
    expect(loadMissionState().dayNumber).toBe(48)
  })

  it('handles storage write errors and BroadcastChannel delivery safely', () => {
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
      throw new Error('Quota exceeded')
    })

    const state = createInitialMissionState('2026-12-03T12:00:00.000Z')
    publishMissionState(state)

    expect(postMessage).toHaveBeenCalledWith(state)
    expect(close).toHaveBeenCalled()
  })

  it('receives updates via BroadcastChannel and storage events and unsubscribes cleanly', () => {
    const listeners: Array<(event: MessageEvent<unknown>) => void> = []
    const close = vi.fn<() => void>()
    class MockChannel {
      name: string
      constructor(name: string) {
        this.name = name
      }
      addEventListener = (_type: string, cb: (event: MessageEvent<unknown>) => void) => {
        listeners.push(cb)
      }
      postMessage = vi.fn<(data: unknown) => void>()
      close = close
    }
    vi.stubGlobal('BroadcastChannel', MockChannel)

    const onState = vi.fn<(state: NamibMissionState) => void>()
    const unsubscribe = subscribeMissionSync(onState)
    const state = createInitialMissionState('2026-12-03T12:00:00.000Z')

    listeners[0]?.({ data: { invalid: true } } as MessageEvent<unknown>)
    listeners[0]?.({ data: state } as MessageEvent<unknown>)
    expect(onState).toHaveBeenCalledTimes(1)

    window.dispatchEvent(new StorageEvent('storage', { key: 'other-key', newValue: '{}' }))
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: '{bad' }))
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: JSON.stringify(state) }))
    expect(onState).toHaveBeenCalledTimes(2)
    expect(CHANNEL_NAME).toBe('namib-flow-sync')

    unsubscribe()
    expect(close).toHaveBeenCalled()
  })
})
