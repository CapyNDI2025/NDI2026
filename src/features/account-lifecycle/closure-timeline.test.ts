import { describe, expect, it } from 'vitest'
import { closedMilestones, plannedMilestones, purgeDate, ringView, urgencyOf } from './closure-timeline.ts'
import { DAY_MS, HOUR_MS, REMINDER_BEFORE_MS } from './config.ts'
import { formatDate } from './format.ts'
import type { HistoryEntry } from './types.ts'
import { makeAccount, NOW } from '../../test/lifecycle-fixtures.ts'

const CLOSE_AT = NOW + 10 * DAY_MS

function entry(at: number, to: HistoryEntry['to']): HistoryEntry {
  return { id: `entry-${at}`, at, actorId: 'account-1', from: null, to, note: null }
}

describe('urgencyOf', () => {
  it.each([
    [REMINDER_BEFORE_MS + 1, 'calm'],
    [REMINDER_BEFORE_MS, 'reminder'],
    [DAY_MS, 'reminder'],
    [DAY_MS - 1, 'imminent'],
    [0, 'imminent'],
    [-HOUR_MS, 'imminent'],
  ] as const)('classifies %d ms left as %s', (remaining, expected) => {
    expect(urgencyOf(remaining)).toBe(expected)
  })
})

describe('ringView', () => {
  const scheduledAt = NOW - 2 * DAY_MS
  const account = makeAccount({
    status: 'closure_scheduled',
    updatedAt: NOW,
    history: [entry(NOW - 9 * DAY_MS, 'closure_scheduled'), entry(NOW - 5 * DAY_MS, 'active'), entry(scheduledAt, 'closure_scheduled')],
  })

  it('measures the time left against the latest scheduling, not the last update', () => {
    expect(ringView(account, CLOSE_AT, NOW)).toEqual({ fraction: 10 / 12, urgency: 'calm' })
  })

  it.each([
    ['full right after scheduling', scheduledAt, 1],
    ['clamped to 1 before scheduling', scheduledAt - DAY_MS, 1],
    ['empty at the deadline', CLOSE_AT, 0],
    ['clamped to 0 past the deadline', CLOSE_AT + HOUR_MS, 0],
  ])('is %s', (_, now, fraction) => {
    expect(ringView(account, CLOSE_AT, now).fraction).toBe(fraction)
  })

  it('turns amber at the reminder moment and red under 24 hours', () => {
    expect(ringView(account, CLOSE_AT, CLOSE_AT - REMINDER_BEFORE_MS).urgency).toBe('reminder')
    expect(ringView(account, CLOSE_AT, CLOSE_AT - DAY_MS + 1).urgency).toBe('imminent')
  })

  it('falls back to the last update when the history has no scheduling entry', () => {
    const plain = makeAccount({ status: 'closure_scheduled', updatedAt: NOW - 10 * DAY_MS })
    expect(ringView(plain, CLOSE_AT, NOW).fraction).toBe(0.5)
  })

  it('stays within bounds when the window is empty', () => {
    const late = makeAccount({ status: 'closure_scheduled', updatedAt: CLOSE_AT })
    expect(ringView(late, CLOSE_AT, CLOSE_AT).fraction).toBe(0)
  })
})

describe('purgeDate', () => {
  it.each([
    ['standard', 30],
    ['extended', 365],
  ] as const)('keeps %s data %d days after closing', (retention, days) => {
    expect(purgeDate(CLOSE_AT, retention)).toBe(CLOSE_AT + days * DAY_MS)
  })
})

describe('plannedMilestones', () => {
  it('lists today, the planned reminder, the closure and the purge with full sentences', () => {
    expect(plannedMilestones(NOW, CLOSE_AT, 'standard', null)).toEqual([
      { id: 'today', at: NOW, done: false, text: "Aujourd'hui, 4 décembre 2026" },
      { id: 'reminder', at: CLOSE_AT - REMINDER_BEFORE_MS, done: false, text: 'Rappel J-2 prévu le 12 décembre 2026' },
      { id: 'closure', at: CLOSE_AT, done: false, text: 'Fermeture du compte le 14 décembre 2026' },
      { id: 'purge', at: CLOSE_AT + 30 * DAY_MS, done: false, text: 'Purge définitive des données le 13 janvier 2027' },
    ])
  })

  it('moves the purge one year after closing with the extended retention', () => {
    const purge = plannedMilestones(NOW, CLOSE_AT, 'extended', null).at(-1)
    expect(purge?.text).toBe(`Purge définitive des données le ${formatDate(CLOSE_AT + 365 * DAY_MS)}`)
  })

  it('checks the sent reminder and keeps the milestones in chronological order', () => {
    const sentAt = CLOSE_AT - REMINDER_BEFORE_MS
    const now = sentAt + HOUR_MS
    const milestones = plannedMilestones(now, CLOSE_AT, 'standard', sentAt)
    expect(milestones.map(({ id }) => id)).toEqual(['reminder', 'today', 'closure', 'purge'])
    expect(milestones[0]).toEqual({ id: 'reminder', at: sentAt, done: true, text: `Rappel J-2 envoyé le ${formatDate(sentAt)}` })
  })
})

describe('closedMilestones', () => {
  it('shows the closing date, today and the data deletion date', () => {
    const closedAt = NOW - 3 * DAY_MS
    const purgeAt = closedAt + 30 * DAY_MS
    expect(closedMilestones(NOW, closedAt, purgeAt)).toEqual([
      { id: 'closure', at: closedAt, done: true, text: `Fermé le ${formatDate(closedAt)}` },
      { id: 'today', at: NOW, done: false, text: "Aujourd'hui, 4 décembre 2026" },
      { id: 'purge', at: purgeAt, done: false, text: `Données supprimées le ${formatDate(purgeAt)}` },
    ])
  })
})
