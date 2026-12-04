import { describe, expect, it } from 'vitest'
import { createInitialPulseState } from '../namib-pulse/defaults.ts'
import { planReturnToCamp, roverBattery } from './return-route.ts'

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
