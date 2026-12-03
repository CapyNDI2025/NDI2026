import { describe, expect, it } from 'vitest'
import { DAY_MS, HOUR_MS, MIN_CLOSURE_DELAY_MS, REMINDER_BEFORE_MS } from './config.ts'
import {
  closureCountdown,
  dueClosures,
  dueReminders,
  earliestClosureDate,
  markReminderSent,
} from './schedule.ts'
import type { Account, ClosurePlan } from './types.ts'
import { makeAccount, NOW } from '../../test/lifecycle-fixtures.ts'

const CLOSE_AT = NOW + 10 * DAY_MS
const REMINDER_AT = CLOSE_AT - REMINDER_BEFORE_MS

function scheduled(id: string, closure: Partial<ClosurePlan> = {}): Account {
  return makeAccount({
    id,
    status: 'closure_scheduled',
    closure: { closeAt: CLOSE_AT, retention: 'standard', reminderSentAt: null, ...closure },
  })
}

describe('dueReminders', () => {
  it('ignores a scheduled closure whose reminder is one millisecond too early', () => {
    expect(dueReminders([scheduled('a')], REMINDER_AT - 1)).toEqual([])
  })

  it('includes a scheduled closure exactly at the reminder boundary', () => {
    expect(dueReminders([scheduled('a')], REMINDER_AT)).toEqual(['a'])
  })

  it('includes a scheduled closure after the reminder boundary', () => {
    expect(dueReminders([scheduled('a')], CLOSE_AT)).toEqual(['a'])
  })

  it('does not return an account whose reminder was already sent', () => {
    const sent = scheduled('a', { reminderSentAt: REMINDER_AT })
    expect(dueReminders([sent], CLOSE_AT)).toEqual([])
  })

  it('ignores accounts without a scheduled closure', () => {
    const active = makeAccount({ id: 'active', status: 'active' })
    expect(dueReminders([active], CLOSE_AT)).toEqual([])
  })

  it('returns an empty list for no accounts', () => {
    expect(dueReminders([], CLOSE_AT)).toEqual([])
  })
})

describe('dueClosures', () => {
  it('ignores a scheduled closure one millisecond before closeAt', () => {
    expect(dueClosures([scheduled('a')], CLOSE_AT - 1)).toEqual([])
  })

  it('includes a scheduled closure exactly at closeAt', () => {
    expect(dueClosures([scheduled('a')], CLOSE_AT)).toEqual(['a'])
  })

  it('ignores accounts without a scheduled closure', () => {
    const active = makeAccount({ id: 'active', status: 'active' })
    expect(dueClosures([active], CLOSE_AT + DAY_MS)).toEqual([])
  })

  it('returns an empty list for no accounts', () => {
    expect(dueClosures([], CLOSE_AT)).toEqual([])
  })
})

describe('markReminderSent', () => {
  it('stamps reminderSentAt on the closure plan', () => {
    const account = scheduled('a')
    const marked = markReminderSent(account, REMINDER_AT)
    expect(marked.closure).toEqual({ closeAt: CLOSE_AT, retention: 'standard', reminderSentAt: REMINDER_AT })
  })

  it('leaves the original account untouched', () => {
    const account = scheduled('a')
    markReminderSent(account, REMINDER_AT)
    expect(account.closure?.reminderSentAt).toBeNull()
  })

  it('returns the account unchanged when no closure is planned', () => {
    const active = makeAccount({ id: 'active', status: 'active' })
    expect(markReminderSent(active, REMINDER_AT)).toBe(active)
  })
})

describe('earliestClosureDate', () => {
  it('rounds up to the next day when now + delay is not at UTC midnight', () => {
    // 4 déc. 2026 02:00 UTC + 3 j = 7 déc. 02:00 UTC, donc le 8 déc.
    expect(earliestClosureDate(NOW)).toBe('2026-12-08')
  })

  it('keeps the same day when now + delay falls exactly on UTC midnight', () => {
    const midnight = Date.UTC(2026, 11, 4, 0, 0)
    expect(midnight + MIN_CLOSURE_DELAY_MS).toBe(Date.UTC(2026, 11, 7, 0, 0))
    expect(earliestClosureDate(midnight)).toBe('2026-12-07')
  })

  it('rounds up by one day for a single millisecond past midnight', () => {
    const justAfterMidnight = Date.UTC(2026, 11, 4, 0, 0) + 1
    expect(earliestClosureDate(justAfterMidnight)).toBe('2026-12-08')
  })
})

describe('closureCountdown', () => {
  it('formats the remaining time until closeAt', () => {
    const account = scheduled('a')
    expect(closureCountdown(account, CLOSE_AT - 2 * DAY_MS - 4 * HOUR_MS)).toBe('2 j 4 h')
  })

  it('reports the deadline as reached once closeAt has passed', () => {
    expect(closureCountdown(scheduled('a'), CLOSE_AT + HOUR_MS)).toBe('échéance atteinte')
  })

  it('returns null when no closure is scheduled', () => {
    const active = makeAccount({ id: 'active', status: 'active' })
    expect(closureCountdown(active, NOW)).toBeNull()
  })
})
