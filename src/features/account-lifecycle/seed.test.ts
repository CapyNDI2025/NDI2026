import { describe, expect, it } from 'vitest'
import { NOW, STAFF } from '../../test/lifecycle-fixtures.ts'
import { seedState } from './seed.ts'
import { parseState } from './state-schema.ts'
import type { Account } from './types.ts'

const state = seedState(NOW)

function accountById(id: string): Account | undefined {
  return state.accounts.find((account) => account.id === id)
}

describe('seedState', () => {
  it('passes the persistence validation', () => {
    expect(parseState(state)).not.toBeNull()
    expect(parseState(JSON.parse(JSON.stringify(state)))).toEqual(state)
  })

  it('is deterministic for a given instant', () => {
    expect(seedState(NOW)).toEqual(state)
  })

  it('starts with the QG staff, no notification and no clock offset', () => {
    expect(state.staff).toEqual(STAFF)
    expect(state.notifications).toEqual([])
    expect(state.clockOffsetMs).toBe(0)
  })

  it('provides the active member test account', () => {
    expect(accountById('demo-member')).toMatchObject({
      status: 'active',
      login: 'lea.martin',
      onboardingDone: [],
      request: { fullName: 'Léa Martin' },
    })
  })

  it('provides a pending request awaiting review', () => {
    expect(accountById('demo-pending')).toMatchObject({
      status: 'submitted',
      login: null,
      request: { fullName: 'Noé Petit' },
    })
  })

  it('provides a paused request with a readable reason', () => {
    const paused = accountById('demo-paused')
    expect(paused).toMatchObject({ status: 'paused', login: null, request: { fullName: 'Inès Roux' } })
    expect(paused?.request.equipment).toContain('gps-beacon')
    expect(paused?.history.at(-1)).toMatchObject({
      to: 'paused',
      actorId: 'staff-admin',
      note: 'Balise GPS en rupture : commande lancée',
    })
  })

  it('uses example e-mail domains only', () => {
    const emails = [
      ...state.staff.map((member) => member.email),
      ...state.accounts.map((account) => account.request.email),
    ]

    expect(emails.every((email) => email.endsWith('.example'))).toBe(true)
  })

  it.each(state.accounts)('keeps a coherent history for $id', (account) => {
    const { history } = account
    const ats = history.map((entry) => entry.at)

    expect(history[0]).toMatchObject({ from: null, to: 'submitted', actorId: account.id })
    history.slice(1).forEach((entry, index) => expect(entry.from).toBe(history[index]?.to))
    expect(history.at(-1)?.to).toBe(account.status)
    expect(ats).toEqual(ats.toSorted((a, b) => a - b))
    expect(account.createdAt).toBe(ats[0])
    expect(account.updatedAt).toBe(ats.at(-1))
    expect(ats.every((at) => at <= NOW)).toBe(true)
    expect(new Set(history.map((entry) => entry.id)).size).toBe(history.length)
  })
})
