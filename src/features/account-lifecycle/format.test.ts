import { describe, expect, it } from 'vitest'
import { DAY_MS, HOUR_MS, MINUTE_MS } from './config.ts'
import { epochToIsoDate, formatCountdown, formatDate, formatDateTime, isoDateToEpoch } from './format.ts'

const DEC_4_2026_0200_UTC = Date.UTC(2026, 11, 4, 2, 0)

describe('formatDateTime', () => {
  it('formats in French with the Paris time zone', () => {
    expect(formatDateTime(DEC_4_2026_0200_UTC)).toBe('4 déc. 2026, 03:00')
  })
})

describe('formatDate', () => {
  it('formats a long French date', () => {
    expect(formatDate(DEC_4_2026_0200_UTC)).toBe('4 décembre 2026')
  })
})

describe('formatCountdown', () => {
  it.each([
    [0, 'échéance atteinte'],
    [-5 * MINUTE_MS, 'échéance atteinte'],
    [30_000, "moins d'une minute"],
    [12 * MINUTE_MS, '12 min'],
    [3 * HOUR_MS + 12 * MINUTE_MS, '3 h 12 min'],
    [2 * DAY_MS + 4 * HOUR_MS + 59 * MINUTE_MS, '2 j 4 h'],
  ])('formats %d ms as "%s"', (ms, expected) => {
    expect(formatCountdown(ms)).toBe(expected)
  })
})

describe('ISO dates', () => {
  it('round-trips a valid date at UTC midnight', () => {
    const ms = isoDateToEpoch('2026-12-31')

    expect(ms).toBe(Date.UTC(2026, 11, 31))
    expect(epochToIsoDate(DEC_4_2026_0200_UTC)).toBe('2026-12-04')
  })

  it.each(['', '2026-13-01', '2026-02-30', '04/12/2026', '2026-1-1'])('rejects the invalid date "%s"', (iso) => {
    expect(isoDateToEpoch(iso)).toBeNull()
  })
})
