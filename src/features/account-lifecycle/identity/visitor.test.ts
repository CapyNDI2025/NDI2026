import { describe, expect, it } from 'vitest'
import { ADMIN, LEAD, makeAccount, makeRequest, makeState } from '../../../test/lifecycle-fixtures.ts'
import type { AccountStatus } from '../types.ts'
import { findSignedInUser, toCockpitVisitor } from './visitor.ts'

describe('toCockpitVisitor', () => {
  it.each([
    [ADMIN, { displayName: 'Camille Durand', roleLabel: 'QG : administration', kind: 'admin' }],
    [LEAD, { displayName: 'Sacha Morel', roleLabel: 'Chef ou cheffe de mission', kind: 'lead' }],
  ])('follows the role of a member of the HQ staff', (staffMember, visitor) => {
    expect(toCockpitVisitor(staffMember)).toEqual(visitor)
  })

  it.each<[AccountStatus, string]>([
    ['submitted', 'pending'],
    ['in_review', 'pending'],
    ['paused', 'paused'],
    ['active', 'member'],
    ['closure_scheduled', 'member'],
    ['rejected', 'member'],
    ['closed', 'member'],
  ])('turns an account %s into a %s visitor', (status, kind) => {
    expect(toCockpitVisitor(makeAccount({ status })).kind).toBe(kind)
  })

  it('names an account after its request and its expedition role', () => {
    const account = makeAccount({ request: makeRequest({ fullName: 'Noé Petit', expeditionRole: 'scientist' }) })

    expect(toCockpitVisitor(account)).toEqual({ displayName: 'Noé Petit', roleLabel: 'Scientifique', kind: 'pending' })
  })
})

describe('findSignedInUser', () => {
  const state = makeState({ accounts: [makeAccount({ id: 'demo-member' })] })

  it.each([
    ['a member of the HQ staff', ADMIN.id, ADMIN],
    ['an account', 'demo-member', state.accounts[0]],
    ['nobody for an unknown id', 'ghost', null],
  ])('finds %s', (_who, userId, expected) => {
    expect(findSignedInUser(state, userId)).toBe(expected)
  })
})
