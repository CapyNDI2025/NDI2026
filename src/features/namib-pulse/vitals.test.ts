import { describe, expect, it } from 'vitest'
import { bpmTone, describeVitals, energyTone, hydrationTone, isHeartRacing, namibClock, namibHour, ringFill } from './vitals.ts'

describe('vital tones', () => {
  it.each([
    [74, 'ok'],
    [105, 'ok'],
    [106, 'warn'],
    [130, 'warn'],
    [131, 'danger'],
  ] as const)('rates a %i BPM pulse as %s', (bpm, tone) => {
    expect(bpmTone(bpm)).toBe(tone)
  })

  it.each([
    [78, 'ok'],
    [45, 'ok'],
    [44.9, 'warn'],
    [30, 'warn'],
    [29.9, 'danger'],
  ] as const)('rates %f %% of water as %s', (pct, tone) => {
    expect(hydrationTone(pct)).toBe(tone)
  })

  it.each([
    [82, 'ok'],
    [40, 'ok'],
    [39, 'warn'],
    [25, 'warn'],
    [24, 'danger'],
  ] as const)('rates %f %% of energy as %s', (pct, tone) => {
    expect(energyTone(pct)).toBe(tone)
  })

  it('only lets the heart beat above 105 BPM', () => {
    expect(isHeartRacing(105)).toBe(false)
    expect(isHeartRacing(106)).toBe(true)
  })
})

describe('ringFill', () => {
  it('rounds and clamps the ring between empty and full', () => {
    expect(ringFill(63.6)).toBe(64)
    expect(ringFill(-4)).toBe(0)
    expect(ringFill(140)).toBe(100)
  })
})

describe('describeVitals', () => {
  it('reads the whole face in one sentence', () => {
    expect(describeVitals({ bpm: 74, hydrationPct: 77.6, energyPct: 82, ambientTempC: 43, vigilancePct: 97 })).toBe(
      'Pouls 74 BPM, eau 77 %, énergie 82 %, 43 °C',
    )
  })

  it('does not read a water level under the alert as the alert threshold itself', () => {
    expect(describeVitals({ bpm: 74, hydrationPct: 29.9, energyPct: 24.9, ambientTempC: 43, vigilancePct: 97 })).toBe(
      'Pouls 74 BPM, eau 29 %, énergie 24 %, 43 °C',
    )
  })
})

describe('namibClock', () => {
  it('shows Namibian local time (UTC+2), from an ISO date or a timestamp', () => {
    expect(namibClock('2026-12-04T08:05:09.000Z')).toBe('10:05:09')
    expect(namibClock(Date.parse('2026-12-04T08:05:09.000Z'))).toBe('10:05:09')
  })

  it('never shows "Invalid Date"', () => {
    expect(namibClock('not-a-date')).toBe('--:--:--')
  })
})

describe('namibHour', () => {
  it('gives the Namibian hour with minutes as a fraction, or NaN for an unreadable date', () => {
    expect(namibHour('2026-12-04T12:30:00.000Z')).toBe(14.5)
    expect(namibHour('2026-12-04T22:15:00.000Z')).toBe(0.25)
    expect(namibHour('not-a-date')).toBeNaN()
  })
})
