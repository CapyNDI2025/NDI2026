import { describe, expect, it } from 'vitest'
import { createInitialPulseState } from './defaults.ts'
import { describeStepGoal } from './progress.ts'
import { openJourneyStep, toggleCampTask, togglePackItem } from './simulation.ts'

const NOW = '2026-12-04T00:00:00.000Z'
const base = createInitialPulseState(NOW)

describe('describeStepGoal', () => {
  it('counts checked camp tasks and pack items', () => {
    expect(describeStepGoal(toggleCampTask(openJourneyStep(base, 'camp-check', NOW), 'solar', NOW))).toBe('1 sur 3 vérifications faites')
    expect(describeStepGoal(togglePackItem(openJourneyStep(base, 'pack-prep', NOW), 'water', NOW))).toBe('1 sur 4 objets dans le sac')
  })

  it('states the biometric targets with rounded gauges', () => {
    expect(describeStepGoal(openJourneyStep(base, 'dune-stress', NOW))).toBe('Pouls 142 BPM, objectif sous 100')
    const thirst = openJourneyStep(base, 'thirst-hunger', NOW)
    expect(describeStepGoal({ ...thirst, watch: { ...thirst.watch, hydrationPct: 40.4 } })).toBe('Eau 40 % sur 50 %, énergie 22 % sur 45 %')
  })

  it('shows the distance left on Cap Erg', () => {
    expect(describeStepGoal(openJourneyStep(base, 'desert-nav', NOW))).toBe('1,6 km avant la balise')
  })

  it('has no goal on the helipad or the path', () => {
    expect(describeStepGoal(base)).toBeNull()
    expect(describeStepGoal(openJourneyStep(base, 'helipad-finish', NOW))).toBeNull()
  })
})
