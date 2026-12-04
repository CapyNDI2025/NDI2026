import { describe, expect, it } from 'vitest'
import { createInitialPulseState } from '../namib-pulse/defaults.ts'
import { describeReturn, planReturnToCamp, roverBattery } from './return-route.ts'

describe('roverBattery', () => {
  it('reads the QrX16 battery among the connected gear', () => {
    expect(roverBattery(createInitialPulseState().connectedGear)).toBe(94)
  })

  it('counts a silent robot as empty', () => {
    expect(roverBattery([])).toBe(0)
  })
})

describe('planReturnToCamp', () => {
  it('times the ride at robot pace and checks the battery', () => {
    expect(planReturnToCamp(5.4, 94)).toEqual({ distanceKm: 5.4, durationMin: 41, batteryPct: 94, autonomyKm: 31, reachable: true })
  })

  it('refuses a ride longer than the battery allows', () => {
    expect(planReturnToCamp(12, 30)).toMatchObject({ autonomyKm: 10, reachable: false })
  })

  it('needs no ride when Léa is still at the camp', () => {
    expect(planReturnToCamp(0, 94)).toMatchObject({ durationMin: 0, reachable: true })
  })
})

describe('describeReturn', () => {
  it.each([
    [0, 94, 'Léa est au camp : QrX16 en veille, batterie 94 % (31 km d’autonomie).'],
    [5.4, 94, 'Retour au camp : 5,4 km, environ 41 min avec QrX16, batterie 94 % (31 km d’autonomie).'],
    [12, 30, 'Retour impossible avec QrX16 : 12 km pour batterie 30 % (10 km d’autonomie). Demander l’hélicoptère à Star Command.'],
  ])('describes a %f km ride on %i %% battery', (distanceKm, batteryPct, text) => {
    expect(describeReturn(planReturnToCamp(distanceKm, batteryPct))).toBe(text)
  })
})
