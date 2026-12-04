import { afterEach, describe, expect, it, vi } from 'vitest'
import { createInitialPulseState } from './defaults.ts'
import type { NamibPulseState } from './types.ts'
import { PULSE_STORAGE_KEY, pulseStore } from './store.ts'

describe('namib-pulse store', () => {
  afterEach(() => window.localStorage.clear())

  it('loads defaults on empty/invalid storage and syncs valid state', () => {
    expect(pulseStore.load().watch.bpm).toBe(74)
    window.localStorage.setItem(PULSE_STORAGE_KEY, JSON.stringify({ bad: true }))
    expect(pulseStore.load().watch.bpm).toBe(74)
    window.localStorage.setItem(PULSE_STORAGE_KEY, 'null')
    expect(pulseStore.load().watch.bpm).toBe(74)
    const { crossing: _dropped, ...beforeCrossing } = createInitialPulseState('2026-12-03T12:00:00.000Z')
    window.localStorage.setItem(PULSE_STORAGE_KEY, JSON.stringify({ ...beforeCrossing, dayNumber: 99 }))
    expect(pulseStore.load().dayNumber).toBe(47)

    const onUpdate = vi.fn<(s: NamibPulseState) => void>()
    const unsub = pulseStore.subscribe(onUpdate)
    const next = { ...createInitialPulseState('2026-12-03T12:00:00.000Z'), dayNumber: 55 }
    pulseStore.publish(next)
    expect(pulseStore.load().dayNumber).toBe(55)

    window.dispatchEvent(new StorageEvent('storage', { key: PULSE_STORAGE_KEY, newValue: JSON.stringify(next) }))
    expect(onUpdate).toHaveBeenCalledWith(next)
    unsub()
  })
})
