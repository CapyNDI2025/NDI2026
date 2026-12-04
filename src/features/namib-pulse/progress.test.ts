import { describe, expect, it } from 'vitest'
import { createInitialPulseState } from './defaults.ts'
import { describeStepGoal, tripSummary } from './progress.ts'
import { openJourneyStep, toggleCampTask, togglePackItem } from './simulation.ts'

const NOW = '2026-12-04T00:00:00.000Z'
const base = createInitialPulseState(NOW)

describe('describeStepGoal', () => {
  it('counts checked camp tasks and pack items', () => {
    expect(describeStepGoal(toggleCampTask(openJourneyStep(base, 'camp-check', NOW), 'solar', NOW))).toBe('1 sur 3 vérifications faites')
    expect(describeStepGoal(togglePackItem(openJourneyStep(base, 'pack-prep', NOW), 'water', NOW))).toBe('4 kg sur 10 kg dans le sac')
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

describe('tripSummary', () => {
  it('sums up the journey from the shared state at the start of the day', () => {
    expect(tripSummary(base)).toEqual({
      day: 47,
      distance: '0 km',
      stepsDone: 0,
      stepsTotal: 6,
      packLoad: '0 kg sur 10 kg',
      nextStep: 'Camp',
    })
  })

  it('follows the walked distance, validated steps and packed items', () => {
    const walked = togglePackItem({ ...base, unlockedIndex: 2, stats: { ...base.stats, distanceKm: 3.6 } }, 'water', NOW)
    expect(tripSummary(walked)).toMatchObject({ distance: '3,6 km', stepsDone: 2, packLoad: '4 kg sur 10 kg', nextStep: 'Dune Est' })
  })

  it('caps the steps and ends the journey once the helipad is reached', () => {
    expect(tripSummary({ ...base, unlockedIndex: 6 })).toMatchObject({ stepsDone: 6, nextStep: 'Parcours terminé' })
    expect(tripSummary({ ...base, unlockedIndex: 9 }).stepsDone).toBe(6)
  })
})
