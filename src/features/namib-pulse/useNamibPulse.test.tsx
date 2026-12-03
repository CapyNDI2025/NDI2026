import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { triggerAlertFeedback } from '../namib-flow/feedback.ts'
import { createInitialPulseState } from './defaults.ts'
import { PULSE_STORAGE_KEY } from './store.ts'
import { useNamibPulse } from './useNamibPulse.ts'

vi.mock('../namib-flow/feedback.ts', () => ({
  triggerAlertFeedback: vi.fn<(level: string) => boolean>(() => true),
}))

describe('useNamibPulse', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    window.localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
    window.localStorage.clear()
  })

  it('ticks watch telemetry every second and recovers stress smoothly', () => {
    const { result } = renderHook(() => useNamibPulse())

    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(result.current.state.tickCount).toBe(3)

    act(() => result.current.actions.openStep('dune-stress'))
    expect(result.current.state.watch.bpm).toBe(142)
    expect(triggerAlertFeedback).toHaveBeenCalledWith('critical')

    act(() => result.current.actions.setBreathing(true))
    act(() => {
      vi.advanceTimersByTime(8000)
    })
    expect(result.current.state.watch.bpm).toBeLessThan(100)
  })

  it('exposes checklist, recovery, breach, hazard and reset actions', () => {
    const { result } = renderHook(() => useNamibPulse({ audible: false, simulating: false }))
    const { actions } = result.current

    act(() => {
      actions.openStep('camp-check')
      actions.completeStep()
    })
    expect(result.current.state.feedback?.tone).toBe('danger')

    act(() => {
      actions.toggleCamp('solar')
      actions.toggleCamp('wind')
      actions.toggleCamp('sentinel')
      actions.completeStep()
      actions.continueStep()
      actions.openStep('pack-prep')
      actions.selectMode('raid-4d')
      actions.togglePack('water')
      actions.closeStep()
      actions.drink()
      actions.eat()
      actions.hazard('snake')
      actions.ackHazard()
      actions.breach('immobility')
      actions.confirmAlive()
      actions.reset()
    })
    expect(result.current.state.unlockedIndex).toBe(0)
    expect(result.current.state.deadMan.active).toBe(false)
  })

  it('validates a reached goal by itself and returns to the path two ticks later', () => {
    const { result } = renderHook(() => useNamibPulse({ audible: false }))

    act(() => {
      result.current.actions.openStep('camp-check')
      result.current.actions.toggleCamp('solar')
      result.current.actions.toggleCamp('wind')
      result.current.actions.toggleCamp('sentinel')
    })
    expect(result.current.state.feedback?.tone).toBe('success')
    expect(result.current.state.unlockedIndex).toBe(1)

    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(result.current.state.activeStep).toBeNull()
  })

  it('syncs with remote tab updates and plays success feedback', () => {
    const { result } = renderHook(() => useNamibPulse())
    const remote = { ...createInitialPulseState('2026-12-03T12:00:00.000Z'), dayNumber: 77 }

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: PULSE_STORAGE_KEY, newValue: JSON.stringify(remote) }))
    })
    expect(result.current.state.dayNumber).toBe(77)

    act(() => result.current.actions.openStep('helipad-finish'))
    act(() => result.current.actions.completeStep())
    expect(triggerAlertFeedback).toHaveBeenCalledWith('success')
  })
})
