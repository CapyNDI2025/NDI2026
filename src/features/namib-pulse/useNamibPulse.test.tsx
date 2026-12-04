import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { triggerAlertFeedback } from '../namib-flow/feedback.ts'
import { publishWatchAlert, type WatchAlert } from './alerts/channel.ts'
import { createInitialPulseState } from './defaults.ts'
import { PULSE_STORAGE_KEY } from './store.ts'
import { useNamibPulse } from './useNamibPulse.ts'

vi.mock('../namib-flow/feedback.ts', () => ({
  triggerAlertFeedback: vi.fn<(level: string) => boolean>(() => true),
}))

vi.mock('./alerts/channel.ts', () => ({
  publishWatchAlert: vi.fn<(alert: WatchAlert) => void>(),
}))

function receiveFromOtherTab(state: ReturnType<typeof createInitialPulseState>): void {
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: PULSE_STORAGE_KEY, newValue: JSON.stringify(state) }))
  })
}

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

  it('exposes checklist, recovery, breach, acknowledgement and reset actions', () => {
    const { result } = renderHook(() => useNamibPulse({ audible: false, simulating: false }))
    const { actions } = result.current

    act(() => {
      actions.toggleCamp('solar')
      actions.toggleCamp('wind')
      actions.toggleCamp('sentinel')
      actions.closeStep()
      actions.openStep('pack-prep')
      actions.selectMode('raid-4d')
      actions.togglePack('water')
      actions.closeStep()
      actions.drink()
      actions.eat()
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

  it('walks the Cap Erg crossing every second until a hazard stops it', () => {
    const start = { ...createInitialPulseState('2026-12-03T12:00:00.000Z'), unlockedIndex: 4 }
    window.localStorage.setItem(PULSE_STORAGE_KEY, JSON.stringify(start))
    const { result } = renderHook(() => useNamibPulse({ audible: false }))

    act(() => result.current.actions.openStep('desert-nav'))
    expect(result.current.state.crossing.hazardAtTick).toBe(2)
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(result.current.state.envHazard).toBe('storm')
  })

  it('syncs with remote tab updates and plays success feedback', () => {
    const { result } = renderHook(() => useNamibPulse())
    receiveFromOtherTab({ ...createInitialPulseState('2026-12-03T12:00:00.000Z'), dayNumber: 77 })
    expect(result.current.state.dayNumber).toBe(77)

    act(() => {
      result.current.actions.openStep('camp-check')
      result.current.actions.toggleCamp('solar')
      result.current.actions.toggleCamp('wind')
      result.current.actions.toggleCamp('sentinel')
    })
    expect(triggerAlertFeedback).toHaveBeenCalledWith('success')
  })

  it('warns when another tab reports a blocked step', () => {
    renderHook(() => useNamibPulse({ simulating: false }))

    receiveFromOtherTab({ ...createInitialPulseState(), feedback: { tone: 'danger', title: 'Action requise', detail: 'Buvez.' } })

    expect(triggerAlertFeedback).toHaveBeenCalledWith('warning')
  })

  it('tells Star Command about each new threshold or immobility alert, flagging the simulated ones', () => {
    vi.mocked(publishWatchAlert).mockClear()
    const { result } = renderHook(() => useNamibPulse({ audible: false, simulating: false }))

    act(() => result.current.actions.breach('stress'))
    expect(publishWatchAlert).toHaveBeenLastCalledWith(expect.objectContaining({ metric: 'bpm', value: 144, threshold: 130, simulated: true }))

    act(() => result.current.actions.openStep('thirst-hunger'))
    expect(publishWatchAlert).toHaveBeenLastCalledWith(expect.objectContaining({ metric: 'hydrationPct', value: 24, simulated: false }))

    act(() => result.current.actions.drink())
    expect(publishWatchAlert).toHaveBeenCalledTimes(2)

    act(() => result.current.actions.breach('immobility'))
    expect(publishWatchAlert).toHaveBeenLastCalledWith(expect.objectContaining({ metric: 'immobility', countdownSec: 15, simulated: true }))
  })
})
