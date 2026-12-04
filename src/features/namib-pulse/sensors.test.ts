import { describe, expect, it } from 'vitest'
import { seededRandom } from '../account-lifecycle/card-pattern.ts'
import { WATCH_SEED, ambientTempC, diurnalTempC, noiseAt, pulseVariability, smoothNoise } from './sensors.ts'

const TICKS = Array.from({ length: 2000 }, (_, tick) => tick)

function maxStep(series: readonly number[]): number {
  return Math.max(...series.slice(1).map((value, index) => Math.abs(value - (series[index] ?? value))))
}

describe('noiseAt', () => {
  it('replays the mulberry32 series of the seed, draw by draw, in [-1, 1)', () => {
    const stream = seededRandom(WATCH_SEED)
    const sequential = Array.from({ length: 8 }, () => stream() * 2 - 1)

    expect(sequential.map((_, index) => noiseAt(WATCH_SEED, index))).toEqual(sequential)
    expect(TICKS.every((tick) => Math.abs(noiseAt(7, tick)) <= 1)).toBe(true)
  })

  it('gives the same series for the same seed and another one for another seed', () => {
    expect(TICKS.map((tick) => noiseAt(7, tick))).toEqual(TICKS.map((tick) => noiseAt(7, tick)))
    expect(TICKS.map((tick) => noiseAt(8, tick))).not.toEqual(TICKS.map((tick) => noiseAt(7, tick)))
  })
})

describe('smoothNoise', () => {
  it('passes through a random knot every period and eases between them', () => {
    expect(smoothNoise(7, 30, 15)).toBe(noiseAt(7, 2))
    const series = TICKS.map((tick) => smoothNoise(7, tick, 15))

    expect(series.every((value) => Math.abs(value) <= 1)).toBe(true)
    expect(maxStep(series)).toBeLessThan(0.3)
  })
})

describe('pulseVariability', () => {
  it('stays within ±1.5 BPM yet never repeats a flat line', () => {
    const series = TICKS.map((tick) => pulseVariability(tick))

    expect(series.every((value) => Math.abs(value) <= 1.5)).toBe(true)
    expect(new Set(series.map(Math.round)).size).toBeGreaterThanOrEqual(3)
    expect(TICKS.map((tick) => pulseVariability(tick, 8))).not.toEqual(series)
  })
})

describe('diurnalTempC', () => {
  it.each([
    [5, 16],
    [14, 43],
    [9.5, 29.5],
  ])('reads %f h as %f °C', (hour, tempC) => {
    expect(diurnalTempC(hour)).toBeCloseTo(tempC, 5)
  })

  it('warms through the morning, cools through the night and joins smoothly at midnight', () => {
    expect(diurnalTempC(8)).toBeLessThan(diurnalTempC(11))
    expect(diurnalTempC(18)).toBeGreaterThan(diurnalTempC(23))
    expect(diurnalTempC(23.99)).toBeCloseTo(diurnalTempC(0), 1)
  })
})

describe('ambientTempC', () => {
  it('follows the Namibian clock, cold before dawn and scorching in the afternoon', () => {
    expect(ambientTempC('2026-12-04T03:00:00.000Z', 0)).toBeLessThanOrEqual(18)
    expect(ambientTempC('2026-12-04T12:00:00.000Z', 0)).toBeGreaterThanOrEqual(41)
  })

  it('reads whole degrees, at most 1.4 °C away from the day-night curve', () => {
    const readings = TICKS.map((tick) => ambientTempC('2026-12-04T12:00:00.000Z', tick))

    expect(readings.every((tempC) => Number.isInteger(tempC) && Math.abs(tempC - 43) <= 1.4)).toBe(true)
    expect(new Set(readings).size).toBeGreaterThan(1)
  })

  it('assumes the hottest hour when the clock is unreadable', () => {
    expect(ambientTempC('not-a-date', 0)).toBe(ambientTempC('2026-12-04T12:00:00.000Z', 0))
  })
})
