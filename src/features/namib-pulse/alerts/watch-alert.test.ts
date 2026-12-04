import { describe, expect, it } from 'vitest'
import { createInitialPulseState } from '../defaults.ts'
import { tickWatchSimulation, triggerBreach, triggerEnvHazard } from '../simulation.ts'
import type { WatchAlert } from './channel.ts'
import { describeWatchAlert, detectWatchAlert } from './watch-alert.ts'

const NOW = '2026-12-04T08:05:09.000Z'
const calm = createInitialPulseState(NOW)

describe('detectWatchAlert', () => {
  it.each([
    ['stress', 'bpm', 144, 130],
    ['thirst', 'hydrationPct', 22, 30],
    ['hunger', 'energyPct', 19, 25],
  ] as const)('turns a new %s alert into a %s message for Star Command', (scenario, metric, value, threshold) => {
    const breach = triggerBreach(calm, scenario, NOW)

    expect(detectWatchAlert(calm, breach, true)).toEqual({
      id: breach.activeAlert?.id,
      metric,
      value,
      threshold,
      at: Date.parse(NOW),
      simulated: true,
    })
  })

  it('reads the vital from the raised alert, not from the button pressed', () => {
    const racing = triggerBreach(calm, 'stress', NOW)
    const thirstyWhileRacing = triggerBreach(racing, 'thirst', NOW)

    expect(detectWatchAlert(racing, thirstyWhileRacing, false)).toMatchObject({ metric: 'bpm', value: 144, simulated: false })
  })

  it('tells Star Command once that Léa stopped moving, with the seconds left before the SOS', () => {
    const still = triggerBreach(calm, 'immobility', NOW)

    expect(detectWatchAlert(calm, still, true)).toEqual({
      id: `immobility-${Date.parse(NOW)}`,
      metric: 'immobility',
      countdownSec: 15,
      at: Date.parse(NOW),
      simulated: true,
    })
    expect(detectWatchAlert(still, tickWatchSimulation(still, NOW), false)).toBeNull()
  })

  it('stays silent without a new alert or for hazards the watch does not measure', () => {
    const racing = triggerBreach(calm, 'stress', NOW)

    expect(detectWatchAlert(calm, calm, false)).toBeNull()
    expect(detectWatchAlert(racing, { ...racing, tickCount: 1 }, false)).toBeNull()
    expect(detectWatchAlert(calm, triggerEnvHazard(calm, 'storm', NOW), false)).toBeNull()
  })
})

describe('describeWatchAlert', () => {
  const base: WatchAlert = { id: 'al-1', metric: 'bpm', value: 144, threshold: 130, at: 0, simulated: false }

  it('says the value and the threshold with their unit', () => {
    expect(describeWatchAlert(base)).toBe('Pouls 144 BPM, seuil 130 BPM')
    expect(describeWatchAlert({ ...base, metric: 'hydrationPct', value: 29.94, threshold: 30 })).toBe('Eau 29,9 %, seuil 30 %')
    expect(describeWatchAlert({ ...base, metric: 'energyPct', value: 19, threshold: 25 })).toBe('Énergie 19 %, seuil 25 %')
  })

  it('has no threshold to quote when Léa stopped moving, only the countdown', () => {
    expect(describeWatchAlert({ id: 'immobility-0', metric: 'immobility', countdownSec: 15, at: 0, simulated: true })).toBe(
      'Plus de mouvement, SOS dans 15 s sans réponse',
    )
  })
})
