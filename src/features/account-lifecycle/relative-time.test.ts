import { describe, expect, it } from 'vitest'
import { NOW } from '../../test/lifecycle-fixtures.ts'
import { DAY_MS, HOUR_MS, MINUTE_MS } from './config.ts'
import { formatDateTime } from './format.ts'
import { formatRelativeTime } from './relative-time.ts'

/** `NOW` tombe le vendredi 4 décembre 2026 à 03:00, heure de Paris : minuit à Paris est 23:00 UTC la veille. */
const PARIS_MIDNIGHT = Date.UTC(2026, 11, 3, 23, 0)

describe('formatRelativeTime', () => {
  it.each([
    ['the same instant', NOW, "à l'instant"],
    ['59 seconds ago', NOW - 59_000, "à l'instant"],
    ['a few seconds ahead (clock skew)', NOW + 30_000, "à l'instant"],
    ['exactly one minute ago', NOW - MINUTE_MS, 'il y a 1 min'],
    ['59 minutes 59 seconds ago', NOW - HOUR_MS + 1000, 'il y a 59 min'],
    ['exactly one hour ago', NOW - HOUR_MS, 'il y a 1 h'],
    ['Paris midnight the same day', PARIS_MIDNIGHT, 'il y a 3 h'],
    ['one minute before Paris midnight', PARIS_MIDNIGHT - MINUTE_MS, 'hier à 23:59'],
    ['exactly one day ago', NOW - DAY_MS, 'hier à 03:00'],
    ['two days ago', NOW - 2 * DAY_MS - 50 * MINUTE_MS, 'mercredi à 02:10'],
    ['six days ago', NOW - 6 * DAY_MS, 'samedi à 03:00'],
  ])('formats %s', (_, at, expected) => {
    expect(formatRelativeTime(at, NOW)).toBe(expected)
  })

  it('writes the full date of the shared format from one week on', () => {
    const at = NOW - 7 * DAY_MS

    expect(formatRelativeTime(at, NOW)).toBe(formatDateTime(at))
    expect(formatRelativeTime(at, NOW)).toBe('27 nov. 2026, 03:00')
  })

  it('writes the full date of an entry in the future, once the demo clock is reset', () => {
    const at = NOW + 2 * MINUTE_MS

    expect(formatRelativeTime(at, NOW)).toBe('4 déc. 2026, 03:02')
  })

  it('counts calendar days in Paris across the spring daylight saving change', () => {
    const mondayAfterChange = Date.UTC(2026, 2, 29, 22, 30)
    const sundayMorning = Date.UTC(2026, 2, 29, 8, 0)

    expect(formatRelativeTime(sundayMorning, mondayAfterChange)).toBe('hier à 10:00')
  })
})
