// @vitest-environment node
import { stripVTControlCharacters } from 'node:util'
import { describe, expect, it } from 'vitest'
import { demoState } from '../testing/terminal.ts'
import {
  accountByNumber,
  actorName,
  numberedAccounts,
  numberOf,
  panelName,
  requireAccount,
  shortDate,
  STATUS_SHORT,
  statusBadge,
} from './dossiers.ts'

const LEA = 'demo-member'
const PENDING = 'demo-pending'

describe('dossiers', () => {
  it('numbers dossiers in arrival order', () => {
    const state = demoState()

    expect(numberedAccounts(state).map((account) => account.id)).toEqual([LEA, 'demo-paused', PENDING])
    expect(numberOf(state, PENDING)).toBe(3)
    expect(numberOf(state, 'absent')).toBe(0)
  })

  it.each([['1', LEA], ['3', PENDING]])('finds dossier n°%s', (param, id) => {
    expect(accountByNumber(demoState(), param)?.id).toBe(id)
  })

  it.each([undefined, '0', '4', 'abc', '1e3', '12345', '-1'])('finds nothing for %s', (param) => {
    expect(accountByNumber(demoState(), param)).toBeNull()
  })

  it('formats statuses, dates and actors', () => {
    expect(stripVTControlCharacters(statusBadge('paused'))).toBe('● En pause')
    expect(stripVTControlCharacters(statusBadge('submitted', STATUS_SHORT))).toBe('● En attente du QG')
    expect(shortDate('2026-12-10')).toBe('10/12/26')
    expect(actorName(demoState(), 'staff-admin')).toBe('Camille Durand (QG)')
    expect(actorName(demoState(), PENDING)).toBe('Noé Petit')
    expect(actorName(demoState(), 'system')).toBe('Automatique')
  })

  it('heads the panel with the cleaned name in capitals, cut to the panel width', () => {
    const lea = requireAccount(demoState(), LEA)
    const long = { ...lea, request: { ...lea.request, fullName: `Léa\u001b[2J ${'x'.repeat(60)}` } }

    expect(stripVTControlCharacters(panelName(lea))).toBe('LÉA MARTIN')
    expect(stripVTControlCharacters(panelName(long))).toBe(`LÉA[2J ${'X'.repeat(32)}…`)
  })

  it('requires a dossier that must exist', () => {
    expect(requireAccount(demoState(), LEA).request.fullName).toBe('Léa Martin')
    expect(() => requireAccount(demoState(), 'absent')).toThrow('Dossier absent')
  })
})
