import { describe, expect, it } from 'vitest'
import { CROSSING_TICKS, JOURNEY_STEPS, createInitialPulseState } from './defaults.ts'
import { describeCrossing, openStep, tickJourney, walkCrossing } from './journey.ts'
import { acknowledgeEnvHazard, canCompleteStep } from './simulation.ts'
import type { NamibPulseState } from './types.ts'

const NOW = '2026-12-04T01:00:00.000Z'

function atCapErg(tickCount: number): NamibPulseState {
  return openStep({ ...createInitialPulseState(NOW), unlockedIndex: 4, tickCount }, 'desert-nav', NOW)
}

function tick(state: NamibPulseState, times: number): NamibPulseState {
  let next = state
  for (let i = 0; i < times; i += 1) {
    next = tickJourney(next, NOW)
  }
  return next
}

describe('Cap Erg crossing', () => {
  it('plans a different hazard depending on when the crossing starts', () => {
    expect(atCapErg(0).crossing).toEqual({ walkedTicks: 0, hazardAtTick: 2, hazard: 'storm' })
    expect(atCapErg(5).crossing).toEqual({ walkedTicks: 0, hazardAtTick: 8, hazard: 'snake' })
  })

  it('walks, stops on the hazard, resumes once sheltered and reaches the beacon', () => {
    let state = tick(atCapErg(0), 1)
    expect(state.crossing.walkedTicks).toBe(1)
    expect(describeCrossing(state)).toBe('1,4 km avant la balise')

    state = tick(state, 1)
    expect(state.envHazard).toBe('storm')
    expect(state.crossing.hazardAtTick).toBeNull()
    expect(describeCrossing(state)).toBe('Mettez-vous à l’abri pour reprendre la marche')
    expect(tick(state, 3).crossing.walkedTicks).toBe(1)

    state = tick(acknowledgeEnvHazard(state, NOW), CROSSING_TICKS + 2)
    expect(state.crossing.walkedTicks).toBe(CROSSING_TICKS)
    expect(canCompleteStep(state).ok).toBe(true)
  })

  it('ignores other steps, a replayed Cap Erg and a shown feedback', () => {
    const camp = openStep(createInitialPulseState(NOW), 'camp-check', NOW)
    expect(walkCrossing(camp, NOW)).toBe(camp)

    const replay = openStep({ ...createInitialPulseState(NOW), unlockedIndex: 5 }, 'desert-nav', NOW)
    expect(replay.crossing.hazardAtTick).toBeNull()
    expect(walkCrossing(replay, NOW)).toBe(replay)

    const done = { ...atCapErg(0), feedback: { tone: 'success' as const, title: 'ok', detail: 'ok' } }
    expect(walkCrossing(done, NOW)).toBe(done)
  })

  it('completes the raid when the helipad is reached', () => {
    const finished = openStep({ ...createInitialPulseState(NOW), unlockedIndex: 5 }, 'helipad-finish', NOW)
    expect(finished.unlockedIndex).toBe(JOURNEY_STEPS.length)
  })
})
