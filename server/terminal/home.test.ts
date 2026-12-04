// @vitest-environment node
import { stripVTControlCharacters } from 'node:util'
import { describe, expect, it } from 'vitest'
import type { Account } from '../../src/features/account-lifecycle/types.ts'
import { demoState, expectTerminalText, TEST_NOW } from '../testing/terminal.ts'
import { actionEntries, homeScreen, liveSummary } from './home.ts'

const NOW_ISO = new Date(TEST_NOW).toISOString()

describe('homeScreen', () => {
  it('tells the cockpit story in three lines and lists the commands', () => {
    const text = expectTerminalText(homeScreen('https://namib.example.org', demoState(), NOW_ISO))

    expect(text).toMatch(/│ NAMIBPULSE +Liaison satellite bas débit │/)
    expect(text).toContain('Jour 47 : Léa Martin traverse le Namib, montre NamibPulse X1 au poignet,')
    expect(text).toContain('le robot-mule QrX16 à ses côtés. Le QG Star Command veille sur elle.')
    expect(text).toContain('le même cockpit que le site, en texte')
    expect(text).toContain('COMMANDES')
    expect(text).toContain('curl -sL https://namib.example.org')
    expect(text.endsWith('\n')).toBe(true)
  })

  it('summarises the shared lifecycle state live', () => {
    expect(stripVTControlCharacters(liveSummary(demoState()))).toBe(
      'QG EN DIRECT  ·  3 dossiers  ·  1 actif  ·  1 en attente  ·  1 en pause',
    )
  })

  it('counts scheduled closures as active and singular dossiers without an s', () => {
    const [member] = demoState().accounts
    const state = { ...demoState(), accounts: [{ ...member!, status: 'closure_scheduled' as const }] }

    expect(stripVTControlCharacters(liveSummary(state))).toBe(
      'QG EN DIRECT  ·  1 dossier  ·  1 actif  ·  0 en attente  ·  0 en pause',
    )
  })

  it('suggests applying, then the next decision on the latest dossier waiting for the HQ', () => {
    const text = expectTerminalText(homeScreen('http://localhost:8080', demoState(), NOW_ISO))

    expect(text).toContain('AGIR · VISIBLE EN DIRECT SUR LE SITE')
    expect(text).toContain('curl -sL -d "nom=Ada Lovelace&role=science" http://localhost:8080/postuler')
    expect(text).toContain('Décision du QG : examiner · dossier n°3')
    expect(text).toContain('curl -sL -d "action=examiner" http://localhost:8080/dossier/3')
  })

  it('points to the web screens, with the demo accounts read from the shared state', () => {
    const text = expectTerminalText(homeScreen('http://localhost:8080', demoState(), NOW_ISO))

    expect(text).toContain('LE MÊME COCKPIT DANS UN NAVIGATEUR')
    expect(text).toMatch(/▸ \/montre +Jumeau de la montre NamibPulse X1 de Léa\n/)
    expect(text).toMatch(/▸ \/hq +Star Command, la télé-assistance vie de Léa\n/)
    expect(text).toMatch(/▸ \/acces +Comptes Camille, Sacha, Léa, Inès, Noé · aussi en curl\n/)
  })

  it('stays within 80 columns with a long host and a crowded register', () => {
    const state = demoState()
    const [template] = state.accounts
    const crowd: Account[] = Array.from({ length: 12 }, (_, index) => ({
      ...template!,
      id: `crowd-${index}`,
      createdAt: TEST_NOW + index,
      request: { ...template!.request, fullName: `Bénévole${index} Désert` },
    }))
    const site = `https://${'a'.repeat(28)}.example.org:65535`
    const text = expectTerminalText(homeScreen(site, { ...state, accounts: [...state.accounts, ...crowd] }, NOW_ISO))

    expect(text).toMatch(/Comptes Camille, Sacha, Léa, .+… · aussi en curl/)
  })

  it('only suggests applying when no dossier waits for a decision', () => {
    const state = demoState()
    const settled = { ...state, accounts: state.accounts.map((account) => ({ ...account, status: 'active' as const })) }

    expect(actionEntries(settled).map((entry) => entry.path)).toEqual(['/postuler'])
  })
})
