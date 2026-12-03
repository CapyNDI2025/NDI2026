import { describe, expect, it } from 'vitest'
import {
  ADMIN,
  ADMIN_ACTOR,
  LEAD_ACTOR,
  NOW,
  SYSTEM_ACTOR,
  makeAccount,
  makeRequest,
  memberActor,
} from '../../test/lifecycle-fixtures.ts'
import { DAY_MS, HOUR_MS, MIN_CLOSURE_DELAY_MS, RETENTION_DAYS } from './config.ts'
import { applyEvent, availableEvents, canApply, createAccount, makeLogin, uniqueLogin } from './machine.ts'
import type {
  Account,
  AccountStatus,
  Actor,
  ClosurePlan,
  LifecycleError,
  LifecycleEvent,
  LifecycleEventType,
  Result,
  RetentionPolicy,
  TransitionContext,
} from './types.ts'

/** Instant des transitions testées : une heure après la création du compte. */
const LATER = NOW + HOUR_MS
const EARLIEST_CLOSE_AT = LATER + MIN_CLOSURE_DELAY_MS
const PAUSE_REASON = 'Certificat médical manquant'
const REJECT_REASON = 'Mission déjà complète'

const MEMBER_ACTOR = memberActor(makeAccount())
const OTHER_MEMBER_ACTOR: Actor = { id: 'account-2', role: 'member' }

/** Fermeture arrivée à échéance à l'instant `LATER`, rappel déjà envoyé. */
const DUE_CLOSURE: ClosurePlan = { closeAt: LATER, retention: 'standard', reminderSentAt: LATER - DAY_MS }

const START_REVIEW: LifecycleEvent = { type: 'start_review' }
const PAUSE: LifecycleEvent = { type: 'pause', reason: PAUSE_REASON }
const RESUME: LifecycleEvent = { type: 'resume' }
const APPROVE: LifecycleEvent = { type: 'approve' }
const REJECT: LifecycleEvent = { type: 'reject', reason: REJECT_REASON }
const SCHEDULE: LifecycleEvent = { type: 'schedule_closure', closeAt: EARLIEST_CLOSE_AT, retention: 'extended' }
const CANCEL: LifecycleEvent = { type: 'cancel_closure' }
const CLOSE: LifecycleEvent = { type: 'close' }

const SUBMITTED = makeAccount()
const ACTIVE = makeAccount({ status: 'active', login: 'lea.martin' })
const SCHEDULED = makeAccount({ status: 'closure_scheduled', login: 'lea.martin', closure: DUE_CLOSURE })

function contextFor(actor: Actor, now = LATER): TransitionContext {
  return { now, actor, entryId: 'entry-2' }
}

function unwrap(result: Result<Account>): Account {
  if (!result.ok) {
    throw new Error(`Transition refusée : ${result.error}`)
  }
  return result.value
}

describe('createAccount', () => {
  it('opens a submitted account with a single history entry', () => {
    const request = makeRequest()
    const ctx: TransitionContext = { now: NOW, actor: { id: 'account-9', role: 'member' }, entryId: 'entry-9' }
    const account = createAccount(request, 'account-9', ctx)

    expect(account).toEqual({
      id: 'account-9',
      request,
      status: 'submitted',
      createdAt: NOW,
      updatedAt: NOW,
      login: null,
      closure: null,
      closedAt: null,
      purgeAt: null,
      onboardingDone: [],
      history: [{ id: 'entry-9', at: NOW, actorId: 'account-9', from: null, to: 'submitted', note: null }],
    })
  })
})

interface TransitionCase {
  readonly event: LifecycleEvent
  readonly account: Account
  readonly to: AccountStatus
  readonly actor: Actor
  readonly note?: string
}

const SUCCESSES: readonly TransitionCase[] = [
  { event: START_REVIEW, account: SUBMITTED, to: 'in_review', actor: ADMIN_ACTOR },
  { event: PAUSE, account: SUBMITTED, to: 'paused', actor: ADMIN_ACTOR, note: PAUSE_REASON },
  { event: PAUSE, account: makeAccount({ status: 'in_review' }), to: 'paused', actor: ADMIN_ACTOR, note: PAUSE_REASON },
  { event: RESUME, account: makeAccount({ status: 'paused' }), to: 'in_review', actor: ADMIN_ACTOR },
  { event: APPROVE, account: SUBMITTED, to: 'active', actor: ADMIN_ACTOR },
  { event: APPROVE, account: makeAccount({ status: 'in_review' }), to: 'active', actor: ADMIN_ACTOR },
  { event: REJECT, account: SUBMITTED, to: 'rejected', actor: ADMIN_ACTOR, note: REJECT_REASON },
  { event: REJECT, account: makeAccount({ status: 'in_review' }), to: 'rejected', actor: ADMIN_ACTOR, note: REJECT_REASON },
  { event: REJECT, account: makeAccount({ status: 'paused' }), to: 'rejected', actor: ADMIN_ACTOR, note: REJECT_REASON },
  { event: SCHEDULE, account: ACTIVE, to: 'closure_scheduled', actor: ADMIN_ACTOR },
  { event: SCHEDULE, account: ACTIVE, to: 'closure_scheduled', actor: LEAD_ACTOR },
  { event: SCHEDULE, account: ACTIVE, to: 'closure_scheduled', actor: MEMBER_ACTOR },
  { event: CANCEL, account: SCHEDULED, to: 'active', actor: ADMIN_ACTOR },
  { event: CANCEL, account: SCHEDULED, to: 'active', actor: LEAD_ACTOR },
  { event: CANCEL, account: SCHEDULED, to: 'active', actor: MEMBER_ACTOR },
  { event: CLOSE, account: SCHEDULED, to: 'closed', actor: SYSTEM_ACTOR },
]

describe('applyEvent', () => {
  it.each(SUCCESSES)('$event.type: $account.status -> $to by $actor.role', ({ event, account, to, actor, note }) => {
    const next = unwrap(applyEvent(account, event, contextFor(actor)))

    expect(next).toMatchObject({ status: to, createdAt: NOW, updatedAt: LATER })
    expect(next.history).toEqual([
      ...account.history,
      { id: 'entry-2', at: LATER, actorId: actor.id, from: account.status, to, note: note ?? null },
    ])
  })

  it('assigns the login built from the full name on approval', () => {
    const account = makeAccount({ request: makeRequest({ fullName: 'Léa Martin-Diallo' }) })

    expect(unwrap(applyEvent(account, APPROVE, contextFor(ADMIN_ACTOR))).login).toBe('lea.martin-diallo')
  })

  it('stores the trimmed reason of a pause as the history note', () => {
    const next = unwrap(applyEvent(SUBMITTED, { type: 'pause', reason: '  Balise en panne  ' }, contextFor(ADMIN_ACTOR)))

    expect(next.history.at(-1)?.note).toBe('Balise en panne')
  })

  it('plans a closure at the earliest allowed date with no reminder sent yet', () => {
    const next = unwrap(applyEvent(ACTIVE, SCHEDULE, contextFor(MEMBER_ACTOR)))

    expect(next.closure).toEqual({ closeAt: EARLIEST_CLOSE_AT, retention: 'extended', reminderSentAt: null })
  })

  it('drops the closure plan when the closure is cancelled', () => {
    expect(unwrap(applyEvent(SCHEDULED, CANCEL, contextFor(LEAD_ACTOR))).closure).toBeNull()
  })

  it.each<{ readonly retention: RetentionPolicy; readonly now: number }>([
    { retention: 'standard', now: LATER },
    { retention: 'extended', now: LATER + 10 * DAY_MS },
  ])('closes the account and plans the $retention purge', ({ retention, now }) => {
    const account = makeAccount({ status: 'closure_scheduled', closure: { ...DUE_CLOSURE, retention } })
    const next = unwrap(applyEvent(account, CLOSE, contextFor(SYSTEM_ACTOR, now)))

    expect(next).toMatchObject({ closedAt: now, purgeAt: now + RETENTION_DAYS[retention] * DAY_MS })
  })
})

interface FailureCase {
  readonly name: string
  readonly account: Account
  readonly event: LifecycleEvent
  readonly actor: Actor
  readonly error: LifecycleError
}

const FAILURES: readonly FailureCase[] = [
  { name: 'a member starting the review', account: SUBMITTED, event: START_REVIEW, actor: MEMBER_ACTOR, error: 'forbidden' },
  { name: 'a lead approving', account: SUBMITTED, event: APPROVE, actor: LEAD_ACTOR, error: 'forbidden' },
  { name: 'the system rejecting', account: SUBMITTED, event: REJECT, actor: SYSTEM_ACTOR, error: 'forbidden' },
  { name: 'another member planning a closure', account: ACTIVE, event: SCHEDULE, actor: OTHER_MEMBER_ACTOR, error: 'forbidden' },
  { name: 'the system planning a closure', account: ACTIVE, event: SCHEDULE, actor: SYSTEM_ACTOR, error: 'forbidden' },
  { name: 'another member cancelling a closure', account: SCHEDULED, event: CANCEL, actor: OTHER_MEMBER_ACTOR, error: 'forbidden' },
  { name: 'an admin closing', account: SCHEDULED, event: CLOSE, actor: ADMIN_ACTOR, error: 'forbidden' },
  { name: 'a lead closing', account: SCHEDULED, event: CLOSE, actor: LEAD_ACTOR, error: 'forbidden' },
  { name: 'a member closing their own account', account: SCHEDULED, event: CLOSE, actor: MEMBER_ACTOR, error: 'forbidden' },
  {
    name: 'a lead approving a closed account',
    account: makeAccount({ status: 'closed' }),
    event: APPROVE,
    actor: LEAD_ACTOR,
    error: 'forbidden',
  },
  {
    name: 'a lead rejecting without a reason',
    account: SUBMITTED,
    event: { type: 'reject', reason: '' },
    actor: LEAD_ACTOR,
    error: 'forbidden',
  },
  {
    name: 'a review already started',
    account: makeAccount({ status: 'in_review' }),
    event: START_REVIEW,
    actor: ADMIN_ACTOR,
    error: 'invalid_transition',
  },
  { name: 'resuming a request that is not paused', account: SUBMITTED, event: RESUME, actor: ADMIN_ACTOR, error: 'invalid_transition' },
  {
    name: 'approving a paused request',
    account: makeAccount({ status: 'paused' }),
    event: APPROVE,
    actor: ADMIN_ACTOR,
    error: 'invalid_transition',
  },
  { name: 'rejecting an active account', account: ACTIVE, event: REJECT, actor: ADMIN_ACTOR, error: 'invalid_transition' },
  { name: 'planning the closure of a request', account: SUBMITTED, event: SCHEDULE, actor: MEMBER_ACTOR, error: 'invalid_transition' },
  { name: 'cancelling a closure never planned', account: ACTIVE, event: CANCEL, actor: LEAD_ACTOR, error: 'invalid_transition' },
  { name: 'closing an active account', account: ACTIVE, event: CLOSE, actor: SYSTEM_ACTOR, error: 'invalid_transition' },
  {
    name: 'pausing an active account, even without a reason',
    account: ACTIVE,
    event: { type: 'pause', reason: '   ' },
    actor: ADMIN_ACTOR,
    error: 'invalid_transition',
  },
  {
    name: 'planning too soon the closure of a request',
    account: SUBMITTED,
    event: { type: 'schedule_closure', closeAt: LATER, retention: 'standard' },
    actor: ADMIN_ACTOR,
    error: 'invalid_transition',
  },
  {
    name: 'closing one millisecond before the deadline',
    account: makeAccount({ status: 'closure_scheduled', closure: { ...DUE_CLOSURE, closeAt: LATER + 1 } }),
    event: CLOSE,
    actor: SYSTEM_ACTOR,
    error: 'invalid_transition',
  },
  {
    name: 'closing without a closure plan',
    account: makeAccount({ status: 'closure_scheduled', closure: null }),
    event: CLOSE,
    actor: SYSTEM_ACTOR,
    error: 'invalid_transition',
  },
  {
    name: 'a pause with a blank reason',
    account: SUBMITTED,
    event: { type: 'pause', reason: '   ' },
    actor: ADMIN_ACTOR,
    error: 'missing_reason',
  },
  {
    name: 'a rejection with an empty reason',
    account: makeAccount({ status: 'paused' }),
    event: { type: 'reject', reason: '' },
    actor: ADMIN_ACTOR,
    error: 'missing_reason',
  },
  {
    name: 'a closure one millisecond too soon',
    account: ACTIVE,
    event: { type: 'schedule_closure', closeAt: EARLIEST_CLOSE_AT - 1, retention: 'standard' },
    actor: MEMBER_ACTOR,
    error: 'closure_too_soon',
  },
  ...[Number.NaN, Number.POSITIVE_INFINITY].map(
    (closeAt): FailureCase => ({
      name: `a closure date of ${closeAt}`,
      account: ACTIVE,
      event: { type: 'schedule_closure', closeAt, retention: 'standard' },
      actor: ADMIN_ACTOR,
      error: 'closure_too_soon',
    }),
  ),
]

describe('applyEvent failures', () => {
  it.each(FAILURES)('refuses $name with $error and leaves the account untouched', ({ account, event, actor, error }) => {
    const before = structuredClone(account)

    expect(applyEvent(account, event, contextFor(actor))).toEqual({ ok: false, error })
    expect(account).toEqual(before)
  })
})

describe('applyEvent scenarios', () => {
  it('keeps every pass through pause and resume in the history', () => {
    const steps: readonly LifecycleEvent[] = [PAUSE, RESUME, { type: 'pause', reason: 'Balise GPS à vérifier' }]
    const start = makeAccount({ status: 'in_review' })
    const end = steps.reduce(
      (account, event, index) =>
        unwrap(applyEvent(account, event, { now: LATER + index, actor: ADMIN_ACTOR, entryId: `step-${index}` })),
      start,
    )

    expect(end.history.slice(start.history.length)).toEqual([
      { id: 'step-0', at: LATER, actorId: ADMIN.id, from: 'in_review', to: 'paused', note: PAUSE_REASON },
      { id: 'step-1', at: LATER + 1, actorId: ADMIN.id, from: 'paused', to: 'in_review', note: null },
      { id: 'step-2', at: LATER + 2, actorId: ADMIN.id, from: 'in_review', to: 'paused', note: 'Balise GPS à vérifier' },
    ])
  })

  it('arms a fresh reminder when a closure is cancelled then planned again', () => {
    const cancelled = unwrap(applyEvent(SCHEDULED, CANCEL, contextFor(MEMBER_ACTOR)))
    const replanned = unwrap(applyEvent(cancelled, SCHEDULE, contextFor(MEMBER_ACTOR)))

    expect(cancelled.closure).toBeNull()
    expect(replanned.closure?.reminderSentAt).toBeNull()
  })

  it('leaves the source account untouched on success', () => {
    const before = structuredClone(SUBMITTED)

    unwrap(applyEvent(SUBMITTED, APPROVE, contextFor(ADMIN_ACTOR)))

    expect(SUBMITTED).toEqual(before)
  })
})

describe('canApply', () => {
  it.each<{ readonly account: Account; readonly event: LifecycleEvent; readonly actor: Actor; readonly expected: boolean }>([
    { account: SUBMITTED, event: APPROVE, actor: ADMIN_ACTOR, expected: true },
    { account: SUBMITTED, event: APPROVE, actor: LEAD_ACTOR, expected: false },
    { account: ACTIVE, event: APPROVE, actor: ADMIN_ACTOR, expected: false },
    { account: ACTIVE, event: SCHEDULE, actor: MEMBER_ACTOR, expected: true },
  ])('answers $expected for $event.type by $actor.role on a $account.status account', ({ account, event, actor, expected }) => {
    expect(canApply(account, event, actor)).toBe(expected)
  })

  it('does not check the closure deadline, which needs the clock', () => {
    const notDue = makeAccount({ status: 'closure_scheduled', closure: { ...DUE_CLOSURE, closeAt: LATER + DAY_MS } })

    expect(canApply(notDue, CLOSE, SYSTEM_ACTOR)).toBe(true)
  })
})

describe('availableEvents', () => {
  it.each<{ readonly account: Account; readonly actor: Actor; readonly expected: readonly LifecycleEventType[] }>([
    { account: SUBMITTED, actor: ADMIN_ACTOR, expected: ['start_review', 'pause', 'approve', 'reject'] },
    { account: makeAccount({ status: 'in_review' }), actor: ADMIN_ACTOR, expected: ['pause', 'approve', 'reject'] },
    { account: makeAccount({ status: 'paused' }), actor: ADMIN_ACTOR, expected: ['resume', 'reject'] },
    { account: ACTIVE, actor: ADMIN_ACTOR, expected: ['schedule_closure'] },
    { account: SCHEDULED, actor: ADMIN_ACTOR, expected: ['cancel_closure'] },
    { account: makeAccount({ status: 'closed' }), actor: ADMIN_ACTOR, expected: [] },
    { account: SUBMITTED, actor: LEAD_ACTOR, expected: [] },
    { account: SCHEDULED, actor: LEAD_ACTOR, expected: ['cancel_closure'] },
    { account: SUBMITTED, actor: MEMBER_ACTOR, expected: [] },
    { account: ACTIVE, actor: MEMBER_ACTOR, expected: ['schedule_closure'] },
    { account: ACTIVE, actor: OTHER_MEMBER_ACTOR, expected: [] },
    { account: ACTIVE, actor: SYSTEM_ACTOR, expected: [] },
    { account: SCHEDULED, actor: SYSTEM_ACTOR, expected: ['close'] },
  ])('offers $expected to $actor.id on a $account.status account', ({ account, actor, expected }) => {
    expect(availableEvents(account, actor)).toEqual(expected)
  })
})

describe('makeLogin', () => {
  it.each([
    ['Léa Martin-Diallo', 'lea.martin-diallo'],
    ['  Éloïse   Saint-Exupéry ', 'eloise.saint-exupery'],
    ['Jean Noël Ñúñez', 'jean.noel.nunez'],
    ['ZOÉ', 'zoe'],
    ["Łukasz Ørsted-O'Neil", 'ukasz.rsted-oneil'],
    ['   ', 'membre'],
    ['李 明', 'membre'],
  ])('turns %j into %s', (fullName, login) => {
    expect(makeLogin(fullName)).toBe(login)
  })
})

describe('uniqueLogin', () => {
  it.each([
    [[], 'x.y'],
    [['a.b'], 'x.y'],
    [['x.y'], 'x.y2'],
    [['x.y', 'x.y2'], 'x.y3'],
    [['x.y', 'x.y3'], 'x.y2'],
  ])('with %j taken, x.y becomes %s', (taken, login) => {
    expect(uniqueLogin('x.y', new Set(taken))).toBe(login)
  })
})
