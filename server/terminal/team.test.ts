// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Account } from '../../src/features/account-lifecycle/types.ts'
import { demoState, expectTerminalText, TEST_NOW } from '../testing/terminal.ts'
import { teamView } from './team.ts'
import { stillText } from './view.ts'

const SITE = 'https://namib.example.org'

describe('teamView', () => {
  it('lists every dossier of the shared register with its status', () => {
    const text = expectTerminalText(stillText(teamView(SITE, demoState())))

    expect(text).toMatch(/ 1 +Léa Martin +Exploration +\d\d\/12\/26 → \d\d\/04\/27 +● Compte actif/)
    expect(text).toMatch(/ 2 +Inès Roux +Médecine .+● En pause/)
    expect(text).toMatch(/ 3 +Noé Petit +Science .+● Demande envoyée/)
    expect(text).toContain('QG EN DIRECT')
    expect(text).not.toContain('plus anciens')
  })

  it('keeps the fifteen most recent rows and sanitises long names', () => {
    const state = demoState()
    const [template] = state.accounts
    const extra: Account[] = Array.from({ length: 17 }, (_, index) => ({
      ...template!,
      id: `extra-${index}`,
      createdAt: TEST_NOW + index * 1000,
      request: { ...template!.request, fullName: `Membre\u001b[31m ${index} au nom vraiment très long` },
    }))
    const text = expectTerminalText(stillText(teamView(SITE, { ...state, accounts: [...state.accounts, ...extra] })))

    expect(text).toContain('… et 5 dossiers plus anciens')
    expect(text).toMatch(/20 +Membre\[31m 16 au …/)
    expect(text).not.toContain('Léa Martin')
  })
})
