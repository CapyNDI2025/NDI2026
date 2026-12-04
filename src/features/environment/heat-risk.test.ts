import { describe, expect, it } from 'vitest'
import { assessHeatRisk, HEAT_RISK_THRESHOLDS } from './heat-risk.ts'
import type { CampWeather } from './weather.ts'

const MILD: CampWeather = { at: 0, hour: 9, airC: 30, groundC: 40, humidityPct: 20, windKmh: 20, isDay: true, storm: false }
const RESTED = { bpm: 74, hydrationPct: 80 }

describe('assessHeatRisk', () => {
  it('keeps a mild morning with a rested explorer on vigilance, with no reason to worry', () => {
    expect(assessHeatRisk(MILD, RESTED)).toEqual({
      level: 'vigilance',
      score: 0,
      headline: 'Vigilance : conditions supportables',
      advice: 'Buvez régulièrement et gardez un œil sur votre pouls.',
      reasons: [],
    })
  })

  it.each([
    [34, 0],
    [35, 1],
    [40, 2],
    [45, 3],
  ])('scores an air at %i °C with %i point(s)', (airC, score) => {
    expect(assessHeatRisk({ ...MILD, airC }, RESTED).score).toBe(score)
  })

  it.each([
    ['a scorching sand', { groundC: 60 }, 'sol 60 °C'],
    ['a damp heat', { airC: 35, humidityPct: 40 }, 'air humide 40 %, la sueur ne refroidit plus'],
    ['a still heat', { airC: 35, windKmh: 9 }, 'vent faible 9 km/h'],
  ])('adds a point for %s', (_label, change, reason) => {
    expect(assessHeatRisk({ ...MILD, ...change }, RESTED).reasons).toContain(reason)
  })

  it('ignores humidity and calm wind while the air stays cool', () => {
    expect(assessHeatRisk({ ...MILD, humidityPct: 60, windKmh: 2 }, RESTED).score).toBe(0)
  })

  it.each([
    [{ bpm: 110, hydrationPct: 80 }, 1, 'pouls 110 BPM'],
    [{ bpm: 140, hydrationPct: 80 }, 2, 'pouls 140 BPM'],
    [{ bpm: 74, hydrationPct: 40.4 }, 1, 'eau 40 %'],
    [{ bpm: 74, hydrationPct: 24 }, 2, 'eau 24 %'],
  ])('reads Léa physiology %o as %i point(s)', (watch, score, reason) => {
    expect(assessHeatRisk(MILD, watch)).toMatchObject({ score, reasons: [reason] })
  })

  it('turns to danger from the danger threshold', () => {
    const risk = assessHeatRisk({ ...MILD, airC: 45 }, RESTED)
    expect(risk.score).toBe(HEAT_RISK_THRESHOLDS.danger)
    expect(risk).toMatchObject({ level: 'danger', headline: 'Danger : chaleur forte' })
  })

  it('postpones the departure on a 47 °C afternoon when Léa is short of water', () => {
    const risk = assessHeatRisk({ ...MILD, airC: 47, groundC: 70 }, { bpm: 92, hydrationPct: 42 })
    expect(risk.score).toBe(HEAT_RISK_THRESHOLDS.reporter)
    expect(risk).toMatchObject({ level: 'reporter', headline: 'Reporter le départ : risque de coup de chaleur' })
    expect(risk.reasons).toEqual(['air 47 °C', 'sol 70 °C', 'eau 42 %'])
  })
})
