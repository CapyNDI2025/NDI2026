import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInitialMissionState } from './defaults.ts'
import { triggerAlertFeedback } from './feedback.ts'
import { STORAGE_KEY } from './sync.ts'
import { useNamibMission } from './useNamibMission.ts'

vi.mock('./feedback.ts', () => ({
  triggerAlertFeedback: vi.fn<(level: string) => boolean>(() => true),
}))

describe('useNamibMission', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    window.localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
    window.localStorage.clear()
  })

  it('walks the flow, measures reaction time and publishes the state', () => {
    const { result } = renderHook(() => useNamibMission())

    act(() => {
      vi.advanceTimersByTime(5000)
      result.current.actions.validate()
    })
    expect(result.current.state.lastReactionMs).toBe(5000)
    expect(result.current.state.vigilance).toBe('fatigue')
    expect(result.current.state.feedback?.tone).toBe('success')
    expect(triggerAlertFeedback).toHaveBeenCalledWith('success')
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('"currentCard":"health-check"')

    act(() => result.current.actions.next())
    expect(result.current.state.currentCard).toBe('camp-maintenance')

    act(() => result.current.actions.validate())
    expect(result.current.state.feedback?.tone).toBe('danger')
    expect(triggerAlertFeedback).toHaveBeenCalledWith('warning')
  })

  it('exposes every explorer and HQ action', () => {
    const { result } = renderHook(() => useNamibMission({ audible: false }))
    const { actions } = result.current

    act(() => {
      actions.updateHealth({ fatigue: 'tired' })
      actions.resolveCamp('solar')
      actions.selectProfile('raid-4d')
      actions.toggleItem('water')
      actions.injectBattery('radio')
      actions.restoreDevice('radio')
      actions.advanceRaid()
      actions.evacuate('camp')
      actions.postpone()
    })
    const s = result.current.state
    expect(s.health.fatigue).toBe('tired')
    expect(s.expeditionProfile).toBe('raid-4d')
    expect(s.physicalItems[0]?.checked).toBe(true)
    expect(s.evacuation.destination).toBe('camp')
    expect(s.expeditionPostponed).toBe(true)

    act(() => actions.injectAlert('snake'))
    expect(result.current.state.activeAlert?.type).toBe('snake')
    expect(triggerAlertFeedback).not.toHaveBeenCalled()
    act(() => actions.acknowledge())
    expect(result.current.state.activeAlert).toBeNull()

    act(() => actions.reset())
    expect(result.current.state.currentCard).toBe('health-check')
  })

  it('beeps on alerts and escalates the dead man switch to SOS after 15 s', () => {
    const { result } = renderHook(() => useNamibMission())

    act(() => result.current.actions.injectAlert('storm'))
    expect(triggerAlertFeedback).toHaveBeenCalledWith('critical')
    act(() => result.current.actions.acknowledge())

    act(() => result.current.actions.simulateImmobility())
    expect(result.current.state.deadMan.active).toBe(true)

    act(() => {
      vi.advanceTimersByTime(15_000)
    })
    expect(result.current.state.deadMan.sosDispatched).toBe(true)
    act(() => {
      vi.advanceTimersByTime(3000)
    })
    expect(result.current.state.deadMan.secondsRemaining).toBe(0)

    act(() => result.current.actions.confirmAlive())
    expect(result.current.state.deadMan.active).toBe(false)
  })

  it('pauses automatic dead man switch by default and enables it only when autoDeadMan is true', () => {
    const { result: paused } = renderHook(() => useNamibMission())

    act(() => {
      window.dispatchEvent(new Event('devicemotion'))
      vi.advanceTimersByTime(46_000)
    })
    expect(paused.current.state.deadMan.active).toBe(false)

    const { result } = renderHook(() => useNamibMission({ autoDeadMan: true }))

    act(() => {
      window.dispatchEvent(new Event('devicemotion'))
      vi.advanceTimersByTime(46_000)
    })
    expect(result.current.state.deadMan.active).toBe(true)
    expect(result.current.state.deadMan.triggeredReason).toContain('mouvement')
  })

  it('applies states published by another tab', () => {
    const { result } = renderHook(() => useNamibMission())
    const remote = { ...createInitialMissionState('2026-12-03T12:00:00.000Z'), dayNumber: 99 }

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: JSON.stringify(remote) }))
    })
    expect(result.current.state.dayNumber).toBe(99)
  })
})
