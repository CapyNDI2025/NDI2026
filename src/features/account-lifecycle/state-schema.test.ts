import { describe, expect, it } from 'vitest'
import { ADMIN, makeAccount, makeRequest, makeState, NOW } from '../../test/lifecycle-fixtures.ts'
import { isAccessRequest, isLifecycleEvent, parseState } from './state-schema.ts'
import type { LifecycleEvent, Notification } from './types.ts'

const SCHEDULED = makeAccount({
  id: 'account-2',
  status: 'closure_scheduled',
  login: 'lea.martin',
  closure: { closeAt: NOW + 1, retention: 'extended', reminderSentAt: null },
  onboardingDone: ['profile'],
  history: [{ id: 'entry-2', at: NOW, actorId: 'staff-admin', from: 'active', to: 'closure_scheduled', note: null }],
})

const NOTIFICATION: Notification = {
  id: 'n-1',
  at: NOW,
  kind: 'closure_scheduled',
  accountId: 'account-2',
  to: ['account-2'],
  subject: 'Sujet',
  lines: ['Ligne'],
}

const FULL_STATE = makeState({
  accounts: [makeAccount(), SCHEDULED],
  notifications: [NOTIFICATION],
  clockOffsetMs: 3_600_000,
})

const EVENTS: readonly LifecycleEvent[] = [
  { type: 'start_review' },
  { type: 'pause', reason: 'Dossier médical incomplet' },
  { type: 'resume' },
  { type: 'approve' },
  { type: 'reject', reason: 'Mission annulée' },
  { type: 'schedule_closure', closeAt: NOW, retention: 'standard' },
  { type: 'cancel_closure' },
  { type: 'close' },
]

function withStaffMember(overrides: Record<string, unknown>): unknown {
  return { ...FULL_STATE, staff: [{ ...ADMIN, ...overrides }] }
}

function withNotification(overrides: Record<string, unknown>): unknown {
  return { ...FULL_STATE, notifications: [{ ...NOTIFICATION, ...overrides }] }
}

function withAccount(overrides: Record<string, unknown>): unknown {
  return { ...FULL_STATE, accounts: [{ ...SCHEDULED, ...overrides }] }
}

describe('parseState', () => {
  it('accepts a complete valid state', () => {
    expect(parseState(FULL_STATE)).toEqual(FULL_STATE)
  })

  it('accepts a state that went through JSON', () => {
    expect(parseState(JSON.parse(JSON.stringify(FULL_STATE)))).toEqual(FULL_STATE)
  })

  it.each<[string, unknown]>([
    ['null', null],
    ['a string', 'state'],
    ['an array', []],
    ['version 2', { ...FULL_STATE, version: 2 }],
    ['a missing version', { ...FULL_STATE, version: undefined }],
    ['a non-array staff', { ...FULL_STATE, staff: {} }],
    ['an unknown staff role', withStaffMember({ role: 'member' })],
    ['a missing staff e-mail', withStaffMember({ email: undefined })],
    ['a non-finite clock offset', { ...FULL_STATE, clockOffsetMs: Number.NaN }],
    ['an unknown notification kind', withNotification({ kind: 'spam' })],
    ['a non-string recipient', withNotification({ to: [1] })],
    ['an unknown account status', withAccount({ status: 'archived' })],
    ['a missing account id', withAccount({ id: undefined })],
    ['a numeric login', withAccount({ login: 7 })],
    ['an invalid request', withAccount({ request: { ...makeRequest(), equipment: ['jetpack'] } })],
    ['an unknown retention', withAccount({ closure: { ...SCHEDULED.closure, retention: 'forever' } })],
    ['a string reminder date', withAccount({ closure: { ...SCHEDULED.closure, reminderSentAt: 'hier' } })],
    ['an unknown onboarding step', withAccount({ onboardingDone: ['sleep'] })],
    ['a history entry with an unknown origin', withAccount({ history: [{ ...SCHEDULED.history[0], from: 'lost' }] })],
    ['a history entry with a numeric note', withAccount({ history: [{ ...SCHEDULED.history[0], note: 3 }] })],
  ])('rejects a state: %s', (_label, raw) => {
    expect(parseState(raw)).toBeNull()
  })
})

describe('isAccessRequest', () => {
  it('accepts a complete request, with or without equipment', () => {
    expect(isAccessRequest(makeRequest())).toBe(true)
    expect(isAccessRequest(makeRequest({ equipment: [] }))).toBe(true)
  })

  it.each<[string, unknown]>([
    ['null', null],
    ['a numeric full name', { ...makeRequest(), fullName: 42 }],
    ['an unknown expedition role', { ...makeRequest(), expeditionRole: 'tourist' }],
    ['an unknown equipment', { ...makeRequest(), equipment: ['jetpack'] }],
    ['a non-array equipment', { ...makeRequest(), equipment: 'gps-beacon' }],
    ['a missing motivation', { ...makeRequest(), motivation: undefined }],
  ])('rejects a request: %s', (_label, raw) => {
    expect(isAccessRequest(raw)).toBe(false)
  })
})

describe('isLifecycleEvent', () => {
  it.each(EVENTS)('accepts $type', (event) => {
    expect(isLifecycleEvent(event)).toBe(true)
  })

  it.each<[string, unknown]>([
    ['null', null],
    ['a bare event type', 'approve'],
    ['a missing type', {}],
    ['an unknown type', { type: 'delete' }],
    ['an inherited property name as type', { type: 'toString' }],
    ['a pause without reason', { type: 'pause' }],
    ['a rejection with a numeric reason', { type: 'reject', reason: 42 }],
    ['a closure with a string date', { type: 'schedule_closure', closeAt: 'demain', retention: 'standard' }],
    ['a closure with an unknown retention', { type: 'schedule_closure', closeAt: NOW, retention: 'forever' }],
  ])('rejects an event: %s', (_label, raw) => {
    expect(isLifecycleEvent(raw)).toBe(false)
  })
})
