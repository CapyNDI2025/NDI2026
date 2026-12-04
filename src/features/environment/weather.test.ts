import { describe, expect, it } from 'vitest'
import { campForecast, campHour, describeStorm, HOUR_MS, nextStorm, STORM_GUST_KMH, stormHour, weatherAt } from './weather.ts'

const SEED = 47
/** Half past `hour`, local time at the camp (UTC+2), on 4 December 2026. */
const local = (hour: number): number => Date.UTC(2026, 11, 4, hour - 2, 30)
const STORM = stormHour(SEED)

describe('campHour', () => {
  it('reads the hour in Namibia, whatever the viewer time zone', () => {
    expect(campHour(Date.parse('2026-12-04T12:30:00Z'))).toBe(14)
    expect(campHour(Date.parse('2026-12-04T22:10:00Z'))).toBe(0)
  })
})

describe('stormHour', () => {
  it.each([1, 47, 99, 1234])('keeps the storm of day %i in the late afternoon', (seed) => {
    expect(stormHour(seed)).toBeGreaterThanOrEqual(16)
    expect(stormHour(seed)).toBeLessThanOrEqual(19)
    expect(stormHour(seed)).toBe(stormHour(seed))
  })
})

describe('weatherAt', () => {
  it('is deterministic for a seed and an hour', () => {
    expect(weatherAt(local(11), SEED)).toEqual(weatherAt(local(11) + 20 * 60_000, SEED))
    expect(weatherAt(local(11), SEED).at).toBe(local(11) - 30 * 60_000)
  })

  it('bakes the sand near 70 °C and the air near 47 °C in mid-afternoon', () => {
    const peak = weatherAt(local(15), SEED)
    expect(peak).toMatchObject({ hour: 15, isDay: true })
    expect(peak.airC).toBeGreaterThanOrEqual(45)
    expect(peak.airC).toBeLessThanOrEqual(47)
    expect(peak.groundC).toBeGreaterThanOrEqual(68)
    expect(peak.groundC).toBeLessThanOrEqual(70)
    expect(peak.humidityPct).toBeLessThanOrEqual(11)
  })

  it('cools the desert at night, sand colder than the air, damper air', () => {
    const night = weatherAt(local(3), SEED)
    expect(night).toMatchObject({ hour: 3, isDay: false, storm: false })
    expect(night.airC).toBeLessThanOrEqual(22)
    expect(night.groundC).toBeLessThan(night.airC)
    expect(night.humidityPct).toBeGreaterThanOrEqual(36)
  })

  it('blows the storm gusts for two hours in the afternoon', () => {
    expect(weatherAt(local(STORM), SEED)).toMatchObject({ storm: true, windKmh: STORM_GUST_KMH })
    expect(weatherAt(local(STORM + 1), SEED).storm).toBe(true)
    expect(weatherAt(local(STORM + 2), SEED).storm).toBe(false)
  })
})

describe('campForecast', () => {
  it('gives six slots, two hours apart, after the current hour', () => {
    const slots = campForecast(local(8), SEED)
    expect(slots).toHaveLength(6)
    expect(slots.map((slot) => slot.hour)).toEqual([10, 12, 14, 16, 18, 20])
    expect(slots.slice(0, 2).map((slot) => slot.at)).toEqual([local(10), local(12)].map((at) => at - HOUR_MS / 2))
  })

  it('lets the caller choose the size and pace of the timeline', () => {
    expect(campForecast(local(8), SEED, 3, 1).map((slot) => slot.hour)).toEqual([9, 10, 11])
  })
})

describe('nextStorm', () => {
  it('warns hours ahead of the afternoon storm', () => {
    expect(nextStorm(local(STORM - 3), SEED)).toMatchObject({ inHours: 3, weather: { hour: STORM, storm: true } })
  })

  it('says the storm is already over the camp', () => {
    expect(nextStorm(local(STORM), SEED)?.inHours).toBe(0)
  })

  it('stays quiet when no storm is due in the next twelve hours', () => {
    expect(nextStorm(local(21), SEED)).toBeNull()
  })
})

describe('describeStorm', () => {
  const at = (inHours: number) => ({ inHours, weather: weatherAt(local(STORM), SEED) })

  it.each([
    [null, 'Aucun orage prévu dans les 12 prochaines heures.'],
    [at(0), `Orage sur le camp : rafales à ${STORM_GUST_KMH} km/h, restez à l’abri.`],
    [at(3), `Orage imminent vers ${STORM} h (dans 3 h) : rafales à ${STORM_GUST_KMH} km/h.`],
    [at(4), `Orage prévu vers ${STORM} h (dans 4 h) : rafales à ${STORM_GUST_KMH} km/h.`],
  ])('describes %o', (storm, text) => {
    expect(describeStorm(storm)).toBe(text)
  })
})
