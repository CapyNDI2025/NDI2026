import { describe, expect, it } from 'vitest'
import { SUCCESS_DISPLAY_TICKS, autoCompleteStep, closeExpiredFeedback, settleJourney } from './auto-advance.ts'
import { createInitialPulseState } from './defaults.ts'
import { completeActiveStep, openJourneyStep, toggleCampTask } from './simulation.ts'
import type { NamibPulseState } from './types.ts'

const NOW = '2026-12-04T00:00:00.000Z'

function campReady(): NamibPulseState {
  let state = openJourneyStep(createInitialPulseState(NOW), 'camp-check', NOW)
  for (const task of state.campTasks) {
    state = toggleCampTask(state, task.id, NOW)
  }
  return state
}

function ticked(state: NamibPulseState, ticks: number): NamibPulseState {
  return { ...state, tickCount: state.tickCount + ticks }
}

describe('autoCompleteStep', () => {
  it('validates the current step as soon as its goal is reached', () => {
    const state = autoCompleteStep(campReady(), NOW)
    expect(state.unlockedIndex).toBe(1)
    expect(state.feedback).toMatchObject({ tone: 'success', closeAtTick: SUCCESS_DISPLAY_TICKS })
  })

  it('waits while the goal is not reached', () => {
    const state = openJourneyStep(createInitialPulseState(NOW), 'camp-check', NOW)
    expect(autoCompleteStep(state, NOW)).toBe(state)
  })

  it('ignores the path, already shown feedback and a crossing not yet walked', () => {
    const idle = createInitialPulseState(NOW)
    expect(autoCompleteStep(idle, NOW)).toBe(idle)

    const withFeedback = completeActiveStep(campReady(), NOW)
    expect(autoCompleteStep(withFeedback, NOW)).toBe(withFeedback)

    const nav = openJourneyStep({ ...idle, unlockedIndex: 4 }, 'desert-nav', NOW)
    expect(autoCompleteStep(nav, NOW)).toBe(nav)
  })

  it('does not replay a step that was already validated', () => {
    const reopened = { ...campReady(), unlockedIndex: 2 }
    expect(autoCompleteStep(reopened, NOW)).toBe(reopened)
  })
})

describe('closeExpiredFeedback', () => {
  it('keeps the success drawer visible until its closing tick', () => {
    const done = autoCompleteStep(campReady(), NOW)
    expect(closeExpiredFeedback(ticked(done, SUCCESS_DISPLAY_TICKS - 1), NOW).activeStep).toBe('camp-check')

    const closed = closeExpiredFeedback(ticked(done, SUCCESS_DISPLAY_TICKS), NOW)
    expect(closed.activeStep).toBeNull()
    expect(closed.feedback).toBeNull()
  })

  it('leaves manual feedback alone', () => {
    const manual = completeActiveStep(openJourneyStep(createInitialPulseState(NOW), 'camp-check', NOW), NOW)
    const later = ticked(manual, 10)
    expect(closeExpiredFeedback(later, NOW)).toBe(later)
  })
})

describe('settleJourney', () => {
  it('chains closing and validation after each action', () => {
    const done = settleJourney(campReady(), NOW)
    expect(done.feedback?.tone).toBe('success')
    expect(settleJourney(ticked(done, SUCCESS_DISPLAY_TICKS), NOW).activeStep).toBeNull()
  })
})
