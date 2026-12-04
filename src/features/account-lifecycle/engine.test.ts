import { describe, expect, it } from 'vitest'
import { ADMIN, LEAD, NOW, makeAccount, makeRequest, makeState } from '../../test/lifecycle-fixtures.ts'
import { DAY_MS, HOUR_MS, MIN_CLOSURE_DELAY_MS, ONBOARDING_STEP_IDS, REMINDER_BEFORE_MS, RETENTION_DAYS } from './config.ts'
import {
  SYSTEM_ACTOR,
  advanceClock,
  bootstrapState,
  completeOnboarding,
  currentTime,
  dispatch,
  inboxFor,
  resetClock,
  resetDemo,
  resolveActor,
  submitRequest,
  tick,
} from './engine.ts'
import type { EngineResult, IdSource } from './engine.ts'
import { seedState } from './seed.ts'
import { parseState } from './state-schema.ts'
import type { Account, ClosurePlan, LifecycleEvent, LifecycleState, Notification } from './types.ts'

const MEMBER_ID = 'account-1'
const OTHER_ID = 'account-2'
const LATER = NOW + HOUR_MS
const CLOSE_AT = NOW + 10 * DAY_MS
const REMINDER_AT = CLOSE_AT - REMINDER_BEFORE_MS
const PAUSE_REASON = 'Balise GPS en rupture : commande lancée'

const START_REVIEW: LifecycleEvent = { type: 'start_review' }
const PAUSE: LifecycleEvent = { type: 'pause', reason: PAUSE_REASON }
const RESUME: LifecycleEvent = { type: 'resume' }
const APPROVE: LifecycleEvent = { type: 'approve' }
const CLOSE: LifecycleEvent = { type: 'close' }

/** Gèle récursivement : toute mutation de l'entrée lèverait une `TypeError` (modules ES en mode strict). */
function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach((child) => deepFreeze(child))
    Object.freeze(value)
  }
  return value
}

function frozenState(overrides: Partial<LifecycleState> = {}): LifecycleState {
  return deepFreeze(makeState(overrides))
}

function counter(): IdSource {
  let count = 0
  return {
    next: () => {
      count += 1
      return `id-${count}`
    },
  }
}

function unwrap(result: EngineResult): LifecycleState {
  if (!result.ok) {
    throw new Error(`Refusé : ${result.error}`)
  }
  return result.state
}

function accountOf(state: LifecycleState, id = MEMBER_ID): Account {
  return state.accounts.find((account) => account.id === id)!
}

function kindsOf(notifications: readonly Notification[]): readonly string[] {
  return notifications.map((notification) => notification.kind)
}

function active(overrides: Partial<Account> = {}): Account {
  return makeAccount({ status: 'active', login: 'lea.martin', ...overrides })
}

function scheduled(id: string, closure: Partial<ClosurePlan> = {}): Account {
  return active({
    id,
    status: 'closure_scheduled',
    closure: { closeAt: CLOSE_AT, retention: 'standard', reminderSentAt: null, ...closure },
  })
}

function hoursLater(hours: number): number {
  return NOW + hours * HOUR_MS
}

function message(id: string, at: number, to: readonly string[]): Notification {
  return { id, at, kind: 'review_started', accountId: MEMBER_ID, to, subject: 'Sujet', lines: [] }
}

describe('currentTime and resolveActor', () => {
  it('exposes the system actor used for automatic closures', () => {
    expect(SYSTEM_ACTOR).toEqual({ id: 'system', role: 'system' })
  })

  it('shifts the real time by the demo clock offset', () => {
    expect(currentTime(frozenState({ clockOffsetMs: 3 * DAY_MS }), NOW)).toBe(NOW + 3 * DAY_MS)
  })

  it.each([
    [ADMIN.id, { id: ADMIN.id, role: 'admin' }],
    [LEAD.id, { id: LEAD.id, role: 'lead' }],
    [MEMBER_ID, { id: MEMBER_ID, role: 'member' }],
  ])('resolves %s to its role', (userId, actor) => {
    expect(resolveActor(frozenState(), userId)).toEqual(actor)
  })

  it.each(['nobody', SYSTEM_ACTOR.id])('does not resolve the unknown user %s', (userId) => {
    expect(resolveActor(frozenState(), userId)).toBeNull()
  })
})

describe('submitRequest', () => {
  it('creates a submitted account owned by the applicant, alerts the admins and acknowledges receipt', () => {
    const { state, accountId } = submitRequest(frozenState({ accounts: [] }), makeRequest(), counter(), NOW)

    expect(accountId).toBe('id-1')
    expect(accountOf(state, accountId)).toMatchObject({ status: 'submitted', createdAt: NOW, request: makeRequest() })
    expect(accountOf(state, accountId).history).toEqual([
      { id: 'id-2', at: NOW, actorId: accountId, from: null, to: 'submitted', note: null },
    ])
    expect(state.notifications).toEqual([
      expect.objectContaining({ id: 'id-3', at: NOW, kind: 'request_received', accountId, to: [ADMIN.id] }),
      expect.objectContaining({ id: 'id-4', at: NOW, kind: 'request_acknowledged', accountId, to: [accountId] }),
    ])
  })

  it('keeps the existing accounts before the new one', () => {
    const { state } = submitRequest(frozenState(), makeRequest(), counter(), NOW)

    expect(state.accounts.map((account) => account.id)).toEqual([MEMBER_ID, 'id-1'])
  })
})

describe('dispatch', () => {
  const blankPause: LifecycleEvent = { type: 'pause', reason: '   ' }
  const mixed = frozenState({ accounts: [makeAccount(), active({ id: OTHER_ID })] })

  it.each([
    ['an unknown user', MEMBER_ID, START_REVIEW, 'nobody', 'unknown_user'],
    ['a missing account', 'missing', START_REVIEW, ADMIN.id, 'not_found'],
    ['a lead starting a review', MEMBER_ID, START_REVIEW, LEAD.id, 'forbidden'],
    ['the member approving their own request', MEMBER_ID, APPROVE, MEMBER_ID, 'forbidden'],
    ['an admin forcing a closure', MEMBER_ID, CLOSE, ADMIN.id, 'forbidden'],
    ['the approval of an active account', OTHER_ID, APPROVE, ADMIN.id, 'invalid_transition'],
    ['a blank pause reason', MEMBER_ID, blankPause, ADMIN.id, 'missing_reason'],
  ])('refuses %s', (_label, accountId, event, userId, error) => {
    expect(dispatch(mixed, accountId, event, userId, counter(), LATER)).toEqual({ ok: false, error })
  })

  it('applies the event, records the history entry and notifies the member', () => {
    const next = unwrap(dispatch(mixed, MEMBER_ID, START_REVIEW, ADMIN.id, counter(), LATER))

    expect(accountOf(next).status).toBe('in_review')
    expect(accountOf(next).history.at(-1)).toEqual({
      id: 'id-1',
      at: LATER,
      actorId: ADMIN.id,
      from: 'submitted',
      to: 'in_review',
      note: null,
    })
    expect(accountOf(next, OTHER_ID)).toBe(mixed.accounts[1])
    expect(next.notifications).toEqual([
      expect.objectContaining({ id: 'id-2', at: LATER, kind: 'review_started', to: [MEMBER_ID] }),
    ])
    expect(mixed.accounts[0]?.status).toBe('submitted')
  })
})

function approveAll(state: LifecycleState, ids: readonly string[]): LifecycleState {
  return ids.reduce((current, id) => unwrap(dispatch(current, id, APPROVE, ADMIN.id, counter(), LATER)), state)
}

function recapLines(state: LifecycleState, id: string): readonly string[] {
  return state.notifications.find((item) => item.kind === 'activation_recap' && item.accountId === id)?.lines ?? []
}

describe('login uniqueness on approval', () => {
  const namesakes = frozenState({
    accounts: ['a1', 'a2', 'a3'].map((id) => makeAccount({ id })),
  })

  it('gives namesakes lea.martin, lea.martin2 then lea.martin3, and the recap shows the final login', () => {
    const next = approveAll(namesakes, ['a1', 'a2', 'a3'])

    expect(next.accounts.map((account) => account.login)).toEqual(['lea.martin', 'lea.martin2', 'lea.martin3'])
    expect(recapLines(next, 'a3')).toContain('Identifiant : lea.martin3')
  })

  it('keeps a login that is already unique', () => {
    const next = approveAll(frozenState({ accounts: [makeAccount({ request: makeRequest({ fullName: 'Noé Petit' }) }), active({ id: OTHER_ID })] }), [MEMBER_ID])

    expect(accountOf(next).login).toBe('noe.petit')
  })

  it('never reuses the login of a closed account', () => {
    const closed = makeAccount({ id: 'old', status: 'closed', login: 'lea.martin' })
    const next = approveAll(frozenState({ accounts: [closed, makeAccount()] }), [MEMBER_ID])

    expect(accountOf(next).login).toBe('lea.martin2')
  })

  it('makes the fallback login unique too', () => {
    const nameless = makeRequest({ fullName: '李 明' })
    const accounts = ['a1', 'a2'].map((id) => makeAccount({ id, request: nameless }))
    const next = approveAll(frozenState({ accounts }), ['a1', 'a2'])

    expect(next.accounts.map((account) => account.login)).toEqual(['membre', 'membre2'])
  })

  it('avoids the demo member login', () => {
    const demo = seedState(NOW)
    const next = approveAll({ ...demo, accounts: [...demo.accounts, makeAccount()] }, [MEMBER_ID])

    expect(accountOf(next).login).toBe('lea.martin2')
  })
})

describe('completeOnboarding', () => {
  const onboarding = frozenState({ accounts: [active(), active({ id: OTHER_ID }), makeAccount({ id: 'pending' })] })

  it.each([
    ['an unknown user', MEMBER_ID, 'nobody', 'unknown_user'],
    ['a missing account', 'missing', MEMBER_ID, 'not_found'],
    ['an admin', MEMBER_ID, ADMIN.id, 'forbidden'],
    ['another member', MEMBER_ID, OTHER_ID, 'forbidden'],
    ['an account that is not active yet', 'pending', 'pending', 'invalid_transition'],
  ])('refuses %s', (_label, accountId, userId, error) => {
    expect(completeOnboarding(onboarding, accountId, 'profile', userId, LATER)).toEqual({ ok: false, error })
  })

  it('records the step for the owner without sending any notification', () => {
    const next = unwrap(completeOnboarding(onboarding, MEMBER_ID, 'profile', MEMBER_ID, LATER))

    expect(accountOf(next)).toMatchObject({ onboardingDone: ['profile'], updatedAt: LATER })
    expect(accountOf(next, OTHER_ID)).toBe(onboarding.accounts[1])
    expect(next.notifications).toBe(onboarding.notifications)
  })

  it('still accepts a step while the closure is scheduled', () => {
    const state = frozenState({ accounts: [scheduled(MEMBER_ID)] })

    const next = unwrap(completeOnboarding(state, MEMBER_ID, 'cockpit-tour', MEMBER_ID, LATER))

    expect(accountOf(next).onboardingDone).toEqual(['cockpit-tour'])
  })

  it('returns the same state when the step is already done', () => {
    const state = frozenState({ accounts: [active({ onboardingDone: ['profile'] })] })

    expect(completeOnboarding(state, MEMBER_ID, 'profile', MEMBER_ID, LATER)).toEqual({ ok: true, state })
    expect(unwrap(completeOnboarding(state, MEMBER_ID, 'profile', MEMBER_ID, LATER))).toBe(state)
  })
})

describe('tick', () => {
  it('returns the very same state when nothing is due', () => {
    const state = frozenState({ accounts: [scheduled(MEMBER_ID)] })

    expect(tick(state, counter(), REMINDER_AT - 1)).toBe(state)
  })

  it('sends the reminder once, two days before the closure', () => {
    const state = frozenState({ accounts: [scheduled(MEMBER_ID)] })

    const next = tick(state, counter(), REMINDER_AT)

    expect(accountOf(next)).toMatchObject({ status: 'closure_scheduled', closure: { reminderSentAt: REMINDER_AT } })
    expect(next.notifications).toEqual([
      expect.objectContaining({ id: 'id-1', at: REMINDER_AT, kind: 'closure_reminder', to: [MEMBER_ID, ADMIN.id, LEAD.id] }),
    ])
    expect(tick(next, counter(), REMINDER_AT + HOUR_MS)).toBe(next)
  })

  it('sends the reminder before closing when the clock jumps past the deadline', () => {
    const now = CLOSE_AT + DAY_MS
    const state = frozenState({ accounts: [scheduled(MEMBER_ID)] })

    const next = tick(state, counter(), now)

    expect(kindsOf(next.notifications)).toEqual(['closure_reminder', 'account_closed'])
    expect(accountOf(next)).toMatchObject({
      status: 'closed',
      closedAt: now,
      purgeAt: now + RETENTION_DAYS.standard * DAY_MS,
      closure: { reminderSentAt: now },
    })
    expect(accountOf(next).history.at(-1)).toMatchObject({ actorId: SYSTEM_ACTOR.id, from: 'closure_scheduled', to: 'closed' })
    expect(tick(next, counter(), now)).toBe(next)
  })

  it('closes without a second reminder when it was already sent', () => {
    const state = frozenState({ accounts: [scheduled(MEMBER_ID, { reminderSentAt: REMINDER_AT })] })

    expect(kindsOf(tick(state, counter(), CLOSE_AT).notifications)).toEqual(['account_closed'])
  })

  it('sends every due reminder before any closure', () => {
    const soon = scheduled(OTHER_ID, { closeAt: CLOSE_AT + DAY_MS })
    const state = frozenState({ accounts: [scheduled(MEMBER_ID), soon] })

    const next = tick(state, counter(), CLOSE_AT)

    expect(next.notifications.map(({ kind, accountId }) => [kind, accountId])).toEqual([
      ['closure_reminder', MEMBER_ID],
      ['closure_reminder', OTHER_ID],
      ['account_closed', MEMBER_ID],
    ])
    expect(accountOf(next, OTHER_ID).status).toBe('closure_scheduled')
  })
})

describe('inboxFor', () => {
  const state = frozenState({
    notifications: [
      message('n1', NOW, [MEMBER_ID]),
      message('n2', LATER, [ADMIN.id]),
      message('n3', LATER, [MEMBER_ID, ADMIN.id]),
      message('n4', NOW - HOUR_MS, [MEMBER_ID]),
    ],
  })

  it.each([
    [MEMBER_ID, ['n3', 'n1', 'n4']],
    [ADMIN.id, ['n3', 'n2']],
    ['nobody', []],
  ])('lists the messages of %s, newest first and last added first on a tie', (userId, expected) => {
    expect(inboxFor(state, userId).map((notification) => notification.id)).toEqual(expected)
  })
})

describe('demo clock', () => {
  it('accumulates the advances', () => {
    const state = frozenState()

    expect(advanceClock(advanceClock(state, DAY_MS), HOUR_MS).clockOffsetMs).toBe(DAY_MS + HOUR_MS)
  })

  it('goes back to the present', () => {
    expect(resetClock(frozenState({ clockOffsetMs: DAY_MS })).clockOffsetMs).toBe(0)
  })

  it('returns the same state when the clock is already at the present', () => {
    const state = frozenState()

    expect(resetClock(state)).toBe(state)
  })
})

describe('bootstrapState', () => {
  const activatedAt = NOW - DAY_MS
  const pausedAt = NOW - HOUR_MS
  const member = active({
    history: [
      { id: 'e1', at: NOW - 2 * DAY_MS, actorId: MEMBER_ID, from: null, to: 'submitted', note: null },
      { id: 'e2', at: activatedAt, actorId: ADMIN.id, from: 'submitted', to: 'active', note: null },
    ],
  })
  const pending = makeAccount({ id: 'pending' })
  const paused = makeAccount({
    id: 'paused',
    status: 'paused',
    history: [
      { id: 'e3', at: NOW - DAY_MS, actorId: 'paused', from: null, to: 'submitted', note: null },
      { id: 'e4', at: pausedAt, actorId: ADMIN.id, from: 'submitted', to: 'paused', note: PAUSE_REASON },
    ],
  })
  const rejected = makeAccount({ id: 'rejected', status: 'rejected' })
  const seed = frozenState({ accounts: [member, pending, paused, rejected] })

  it('announces each demo account in the inboxes, dated from its history', () => {
    const state = bootstrapState(seed, counter(), NOW)

    expect(state.notifications).toEqual([
      expect.objectContaining({ id: 'id-1', at: activatedAt, kind: 'activation_recap', to: [MEMBER_ID, ADMIN.id, LEAD.id] }),
      expect.objectContaining({ id: 'id-2', at: NOW, kind: 'request_received', accountId: 'pending', to: [ADMIN.id] }),
      expect.objectContaining({ id: 'id-3', at: NOW, kind: 'request_acknowledged', accountId: 'pending', to: ['pending'] }),
      expect.objectContaining({ id: 'id-4', at: pausedAt, kind: 'request_paused', accountId: 'paused', to: ['paused'] }),
    ])
    expect(state.notifications[3]?.lines.join(' ')).toContain(PAUSE_REASON)
    expect(state.accounts).toBe(seed.accounts)
    expect(parseState(state)).toEqual(state)
  })

  it('keeps the notifications already present', () => {
    const existing = message('n1', NOW, [MEMBER_ID])
    const state = bootstrapState(frozenState({ accounts: [], notifications: [existing] }), counter(), NOW)

    expect(state.notifications).toEqual([existing])
  })

  it('falls back to now when the history does not record the current status', () => {
    const state = bootstrapState(frozenState({ accounts: [active({ history: [] })] }), counter(), LATER)

    expect(state.notifications).toEqual([expect.objectContaining({ at: LATER, kind: 'activation_recap' })])
  })

  it('skips a pause whose reason is unknown', () => {
    const silent = makeAccount({ status: 'paused', history: [] })

    expect(bootstrapState(frozenState({ accounts: [silent] }), counter(), NOW).notifications).toEqual([])
  })

  it.each([
    [ADMIN.id, ['request_received', 'activation_recap']],
    [LEAD.id, ['activation_recap']],
    ['demo-member', ['activation_recap']],
    ['demo-paused', ['request_paused']],
    ['demo-pending', ['request_acknowledged']],
  ])('fills the inbox of %s from the demo seed', (userId, kinds) => {
    const state = bootstrapState(deepFreeze(seedState(NOW)), counter(), NOW)

    expect(kindsOf(inboxFor(state, userId))).toEqual(kinds)
    expect(parseState(state)).toEqual(state)
  })
})

describe('resetDemo', () => {
  it('rebuilds the seeded demo and its inbox at the given time, with the clock back to the present', () => {
    expect(resetDemo(counter(), LATER)).toEqual(bootstrapState(seedState(LATER), counter(), LATER))
    expect(resetDemo(counter(), LATER).clockOffsetMs).toBe(0)
  })
})

describe('full journey', () => {
  it('goes from the request to the scheduled purge, reminder before closure', () => {
    const ids = counter()
    const submitted = submitRequest(frozenState({ accounts: [] }), makeRequest(), ids, hoursLater(0))
    const { accountId } = submitted
    const reviewed = [START_REVIEW, PAUSE, RESUME, APPROVE].reduce(
      (state, event, index) =>
        unwrap(dispatch(deepFreeze(state), accountId, event, ADMIN.id, ids, hoursLater(index + 1))),
      submitted.state,
    )
    const onboarded = ONBOARDING_STEP_IDS.reduce(
      (state, stepId) => unwrap(completeOnboarding(deepFreeze(state), accountId, stepId, accountId, hoursLater(5))),
      reviewed,
    )
    const closeAt = hoursLater(6) + MIN_CLOSURE_DELAY_MS
    const closure: LifecycleEvent = { type: 'schedule_closure', closeAt, retention: 'extended' }
    const planned = deepFreeze(unwrap(dispatch(onboarded, accountId, closure, accountId, ids, hoursLater(6))))

    expect(tick(planned, ids, hoursLater(7))).toBe(planned)

    const travelled = advanceClock(planned, MIN_CLOSURE_DELAY_MS)
    const now = currentTime(travelled, hoursLater(7))
    const closed = tick(travelled, ids, now)
    const account = accountOf(closed, accountId)

    expect(account.history.map((entry) => entry.to)).toEqual([
      'submitted',
      'in_review',
      'paused',
      'in_review',
      'active',
      'closure_scheduled',
      'closed',
    ])
    expect(account.history[2]?.note).toBe(PAUSE_REASON)
    expect(account).toMatchObject({ login: 'lea.martin', onboardingDone: ONBOARDING_STEP_IDS, closedAt: now })
    expect(account.purgeAt).toBe(now + RETENTION_DAYS.extended * DAY_MS)
    const sharedWithStaff = ['account_closed', 'closure_reminder', 'closure_scheduled', 'activation_recap']
    expect(kindsOf(inboxFor(closed, accountId))).toEqual([
      ...sharedWithStaff,
      'request_resumed',
      'request_paused',
      'review_started',
      'request_acknowledged',
    ])
    expect(kindsOf(inboxFor(closed, ADMIN.id))).toEqual([...sharedWithStaff, 'request_received'])

    const allIds = [
      ...closed.accounts.flatMap((item) => [item.id, ...item.history.map((entry) => entry.id)]),
      ...closed.notifications.map((notification) => notification.id),
    ]
    expect(new Set(allIds).size).toBe(allIds.length)
    expect(parseState(closed)).toEqual(closed)
    expect(resetClock(closed).clockOffsetMs).toBe(0)
  })
})
