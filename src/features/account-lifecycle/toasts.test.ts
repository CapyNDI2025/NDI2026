import { afterEach, describe, expect, it, vi } from 'vitest'
import { NOW } from '../../test/lifecycle-fixtures.ts'
import {
  BROWSER_TIMERS,
  TOAST_LIMIT,
  dismissToast,
  enqueueToasts,
  formatToastTime,
  freshNotifications,
  remainingAfter,
} from './toasts.ts'
import type { Notification } from './types.ts'

const ME = 'account-1'

const message = (id: string, to: readonly string[] = [ME]): Notification => ({
  id,
  at: NOW,
  kind: 'review_started',
  accountId: ME,
  to,
  subject: `Message ${id}`,
  lines: [],
})

const ids = (list: readonly Notification[]) => list.map(({ id }) => id)

describe('freshNotifications', () => {
  it('raises no toast for the history already there at the first snapshot', () => {
    expect(freshNotifications(null, [message('a')], ME)).toEqual([])
  })

  it('keeps the new messages of the recipient only, the latest arrival first', () => {
    const before = [message('a')]
    const after = [...before, message('b'), message('c', ['staff-admin']), message('d', ['staff-admin', ME])]
    expect(ids(freshNotifications(before, after, ME))).toEqual(['d', 'b'])
  })

  it('compares by id, so a rebuilt list of known messages raises nothing', () => {
    expect(freshNotifications([message('a')], [message('a')], ME)).toEqual([])
  })
})

describe('toast queue', () => {
  it('puts the fresh toasts first and lets the oldest go beyond the limit', () => {
    const queue = enqueueToasts([message('a'), message('b')], [message('c'), message('d')])
    expect(ids(queue)).toEqual(['c', 'd', 'a'])
    expect(queue).toHaveLength(TOAST_LIMIT)
  })

  it('dismisses one toast by id', () => {
    expect(ids(dismissToast([message('a'), message('b')], 'a'))).toEqual(['b'])
  })
})

describe('remainingAfter', () => {
  it.each([
    [6_000, 4_000, 2_000],
    [2_000, 5_000, 0],
  ])('leaves %i ms minus %i ms elapsed: %i ms', (remaining, elapsed, expected) => {
    expect(remainingAfter(remaining, elapsed)).toBe(expected)
  })
})

describe('formatToastTime', () => {
  it('shows the time of the message in Paris', () => {
    expect(formatToastTime(NOW)).toBe('03:00')
  })
})

describe('BROWSER_TIMERS', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('schedules, cancels and reads the clock through the window timers', () => {
    vi.useFakeTimers({ now: NOW })
    const fired = vi.fn<() => void>()
    BROWSER_TIMERS.setTimeout(fired, 1_000)
    BROWSER_TIMERS.clearTimeout(BROWSER_TIMERS.setTimeout(fired, 2_000))
    vi.advanceTimersByTime(5_000)
    expect(fired).toHaveBeenCalledOnce()
    expect(BROWSER_TIMERS.now()).toBe(NOW + 5_000)
  })
})
