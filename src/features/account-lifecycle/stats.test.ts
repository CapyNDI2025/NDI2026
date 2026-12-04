import { describe, expect, it } from 'vitest'
import { NOW, makeAccount, makeState } from '../../test/lifecycle-fixtures.ts'
import { DAY_MS, HOUR_MS, MINUTE_MS } from './config.ts'
import { describeReceived, formatElapsed, formatRequestCount, hqStats } from './stats.ts'
import type { Account, AccountStatus, HistoryEntry, Notification, NotificationKind } from './types.ts'

/** Minuit UTC du vendredi 4 décembre 2026, jour de `NOW`. */
const TODAY = Date.UTC(2026, 11, 4)

function entry(to: AccountStatus, at: number): HistoryEntry {
  return { id: `entry-${to}-${at}`, at, actorId: 'staff-admin', from: null, to, note: null }
}

function notification(kind: NotificationKind): Notification {
  return { id: `notification-${kind}`, at: NOW, kind, accountId: 'account-1', to: ['staff-admin'], subject: kind, lines: [] }
}

function stats(accounts: readonly Account[], notifications: readonly Notification[] = []) {
  return hqStats(makeState({ accounts, notifications }), NOW)
}

function created(createdAt: number, status: AccountStatus = 'submitted'): Account {
  return makeAccount({ id: `account-${status}-${createdAt}`, status, createdAt })
}

describe('hqStats', () => {
  it('reads an empty expedition as zeros, no delay and seven empty days ending today', () => {
    expect(stats([])).toEqual({
      toProcess: 0,
      paused: 0,
      active: 0,
      closureScheduled: 0,
      remindersSent: 0,
      closed: 0,
      averageValidationMs: null,
      oldestWaitMs: null,
      receivedPerDay: [6, 5, 4, 3, 2, 1, 0].map((daysAgo) => ({ start: TODAY - daysAgo * DAY_MS, count: 0 })),
      receivedTotal: 0,
    })
  })

  it('counts accounts per card, open accounts including scheduled closures, and the closure reminders sent', () => {
    const statuses: readonly AccountStatus[] = ['submitted', 'in_review', 'in_review', 'paused', 'rejected', 'active', 'closure_scheduled', 'closed']
    const kinds: readonly NotificationKind[] = ['closure_reminder', 'closure_scheduled', 'closure_reminder', 'account_closed']

    expect(stats(statuses.map((status) => created(NOW, status)), kinds.map(notification))).toMatchObject({
      toProcess: 3,
      paused: 1,
      active: 2,
      closureScheduled: 1,
      remindersSent: 2,
      closed: 1,
    })
  })

  it('averages the delay from sending to the first activation, ignoring accounts without one', () => {
    const quick = makeAccount({ id: 'quick', status: 'active', createdAt: NOW - 5 * HOUR_MS, history: [entry('submitted', NOW - 5 * HOUR_MS), entry('active', NOW - 3 * HOUR_MS)] })
    const reopened = makeAccount({
      id: 'reopened',
      status: 'active',
      createdAt: NOW - 10 * DAY_MS,
      history: [
        entry('submitted', NOW - 10 * DAY_MS),
        entry('in_review', NOW - 10 * DAY_MS + HOUR_MS),
        entry('active', NOW - 10 * DAY_MS + 4 * HOUR_MS),
        entry('closure_scheduled', NOW - 2 * DAY_MS),
        entry('active', NOW - DAY_MS),
      ],
    })

    expect(stats([quick, reopened, created(NOW - DAY_MS, 'active')]).averageValidationMs).toBe(3 * HOUR_MS)
  })

  it('measures the wait of the oldest request to process, paused and open accounts left out', () => {
    const accounts = [
      created(NOW - HOUR_MS, 'in_review'),
      created(NOW - 2 * HOUR_MS - 14 * MINUTE_MS),
      created(NOW - 5 * DAY_MS, 'paused'),
      created(NOW - 9 * DAY_MS, 'active'),
    ]

    expect(stats(accounts)).toMatchObject({ oldestWaitMs: 2 * HOUR_MS + 14 * MINUTE_MS, averageValidationMs: null })
  })

  it('never reports a negative wait once the demo clock is back to the present', () => {
    expect(stats([created(NOW + HOUR_MS)]).oldestWaitMs).toBe(0)
  })

  it('buckets the requests received per UTC day, from the first day of the window to the end of today', () => {
    const accounts = [
      created(TODAY - 6 * DAY_MS - 1, 'rejected'),
      created(TODAY - 6 * DAY_MS, 'closed'),
      created(TODAY - 2 * DAY_MS + 12 * HOUR_MS, 'active'),
      created(TODAY - DAY_MS - 1, 'paused'),
      created(TODAY + DAY_MS - 1),
      created(TODAY + DAY_MS),
    ]

    const { receivedPerDay, receivedTotal } = stats(accounts)

    expect(receivedPerDay.map((day) => day.count)).toEqual([1, 0, 0, 0, 2, 0, 1])
    expect(receivedTotal).toBe(4)
  })
})

describe('formatElapsed', () => {
  it.each([
    [0, "moins d'une minute"],
    [30_000, "moins d'une minute"],
    [2 * HOUR_MS + 14 * MINUTE_MS, '2 h 14 min'],
    [2 * DAY_MS, '2 j 0 h'],
  ])('reads %i ms as « %s »', (ms, expected) => {
    expect(formatElapsed(ms)).toBe(expected)
  })
})

describe('formatRequestCount', () => {
  it.each([
    [0, '0 demande'],
    [1, '1 demande'],
    [2, '2 demandes'],
  ])('reads %i as « %s »', (count, expected) => {
    expect(formatRequestCount(count)).toBe(expected)
  })
})

describe('describeReceived', () => {
  it('names each UTC day with its count, the unit on the first one only', () => {
    const days = [3, 5, 0, 1, 0, 0, 2].map((count, index) => ({ start: TODAY - (6 - index) * DAY_MS, count }))

    expect(describeReceived(days)).toBe('3 demandes samedi, 5 dimanche, 0 lundi, 1 mardi, 0 mercredi, 0 jeudi, 2 vendredi')
  })

  it('reads a single day and no day at all', () => {
    expect(describeReceived([{ start: TODAY, count: 1 }])).toBe('1 demande vendredi')
    expect(describeReceived([])).toBe('')
  })
})
