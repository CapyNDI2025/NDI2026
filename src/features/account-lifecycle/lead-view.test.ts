import { describe, expect, it } from 'vitest'
import { makeAccount, makeRequest, NOW } from '../../test/lifecycle-fixtures.ts'
import { DAY_MS, HOUR_MS } from './config.ts'
import { leadView } from './lead-view.ts'
import type { Account, AccountStatus, OnboardingStepId } from './types.ts'

interface MemberOptions {
  readonly status?: AccountStatus
  readonly createdAt?: number
  /** Activation `activeFor` ms avant `NOW` ; sans valeur, l'historique ne contient aucune activation. */
  readonly activeFor?: number
  readonly done?: readonly OnboardingStepId[]
  readonly closure?: Account['closure']
}

function member(fullName: string, { status = 'active', createdAt = NOW, activeFor, done = [], closure = null }: MemberOptions = {}) {
  const id = fullName.toLowerCase()
  const activation = activeFor === undefined ? [] : [{ id: `${id}-on`, at: NOW - activeFor, actorId: 'staff-admin', from: 'in_review' as const, to: 'active' as const, note: null }]
  return makeAccount({ id, status, createdAt, request: makeRequest({ fullName }), onboardingDone: done, closure, history: activation })
}

const names = (accounts: readonly Account[]) => accounts.map((account) => account.request.fullName)

const plan = (days: number, reminderSentAt: number | null) => ({ closeAt: NOW + days * DAY_MS, retention: 'standard' as const, reminderSentAt })

describe('leadView', () => {
  it('lists the active team by French alphabetical order, with the onboarding progress', () => {
    const { team } = leadView([
      member('Zoé', { done: ['profile', 'equipment-check', 'cockpit-tour'] }),
      member('Noé', { status: 'submitted' }),
      member('Émile', { status: 'closure_scheduled' }),
      member('Bruno', { status: 'closed' }),
      member('Anna', { status: 'paused' }),
    ], NOW)

    expect(team.map(({ account, done, total }) => [account.request.fullName, done, total])).toEqual([
      ['Émile', 0, 4],
      ['Zoé', 3, 4],
    ])
  })

  it('keeps the requests waiting or under review as arrivals, the oldest first', () => {
    const { arrivals } = leadView([
      member('Récente', { status: 'submitted', createdAt: NOW - HOUR_MS }),
      member('En pause', { status: 'paused', createdAt: NOW - 9 * DAY_MS }),
      member('Ancienne', { status: 'in_review', createdAt: NOW - 3 * DAY_MS }),
      member('Refusée', { status: 'rejected', createdAt: NOW - 9 * DAY_MS }),
    ], NOW)

    expect(names(arrivals)).toEqual(['Ancienne', 'Récente'])
  })

  it('orders the scheduled departures by deadline, with countdown and reminder state', () => {
    const { departures } = leadView([
      member('Lointain', { status: 'closure_scheduled', closure: plan(10, null) }),
      member('Sans plan', { status: 'closure_scheduled' }),
      member('Proche', { status: 'closure_scheduled', closure: plan(1, NOW) }),
      member('Annulé', { status: 'active', closure: plan(5, null) }),
    ], NOW)

    expect(departures.map(({ account, closeAt, countdown, reminderSent }) => [account.request.fullName, closeAt, countdown, reminderSent])).toEqual([
      ['Proche', NOW + DAY_MS, '1 j 0 h', true],
      ['Lointain', NOW + 10 * DAY_MS, '10 j 0 h', false],
    ])
  })

  it.each([
    ['an onboarding left unfinished for 3 days', member('Léa', { activeFor: 3 * DAY_MS, done: ['profile'] }), [3]],
    ['a scheduled departure with an unfinished onboarding', member('Léa', { status: 'closure_scheduled', activeFor: 5 * DAY_MS }), [5]],
    ['an account activated exactly 2 days ago', member('Léa', { activeFor: 2 * DAY_MS }), []],
    ['a finished onboarding', member('Léa', { activeFor: 9 * DAY_MS, done: ['profile', 'equipment-check', 'emergency-contact', 'cockpit-tour'] }), []],
    ['a history without activation', member('Léa'), []],
    ['a request still waiting', member('Léa', { status: 'submitted', activeFor: 9 * DAY_MS }), []],
  ])('nudges for %s', (_case, account, idleDays) => {
    expect(leadView([account], NOW).nudges.map((nudge) => nudge.idleDays)).toEqual(idleDays)
  })

  it('nudges the longest wait first, then by name', () => {
    const { nudges } = leadView([
      member('Zoé', { activeFor: 3 * DAY_MS }),
      member('Paul', { activeFor: 6 * DAY_MS + HOUR_MS }),
      member('Anna', { activeFor: 3 * DAY_MS + HOUR_MS }),
    ], NOW)

    expect(nudges.map(({ member: { account }, idleDays }) => [account.request.fullName, idleDays])).toEqual([
      ['Paul', 6],
      ['Anna', 3],
      ['Zoé', 3],
    ])
  })

  it('returns empty groups for an empty expedition', () => {
    expect(leadView([], NOW)).toEqual({ team: [], arrivals: [], departures: [], nudges: [] })
  })
})
