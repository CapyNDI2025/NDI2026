// @vitest-environment node
import { stripVTControlCharacters } from 'node:util'
import { describe, expect, it } from 'vitest'
import { demoState, expectTerminalText } from '../testing/terminal.ts'
import { actionEntries, homeView, liveSummaryLines } from './home.ts'
import { stillText } from './view.ts'

describe('homeView', () => {
  it('names the app, states its purpose in three lines and lists the commands', () => {
    const text = expectTerminalText(stillText(homeView('https://namib.example.org', demoState())))

    expect(text).toContain('NAMIB FLOW')
    expect(text).toContain('Compagnon de survie dans le Namib')
    expect(text).toContain('QG Star Command')
    expect(text).toContain('Mêmes données que le site')
    expect(text).toContain('COMMANDES')
    expect(text).toContain('curl -sL https://namib.example.org')
    expect(text.endsWith('\n')).toBe(true)
  })

  it('summarises the shared lifecycle state live', () => {
    expect(liveSummaryLines(demoState()).map((line) => stripVTControlCharacters(line))).toEqual([
      'QG EN DIRECT · 3 dossiers',
      '1 actif · 1 en attente · 1 en pause',
    ])
  })

  it('counts scheduled closures as active and singular dossiers without an s', () => {
    const [member] = demoState().accounts
    const state = { ...demoState(), accounts: [{ ...member!, status: 'closure_scheduled' as const }] }

    expect(liveSummaryLines(state).map((line) => stripVTControlCharacters(line))).toEqual([
      'QG EN DIRECT · 1 dossier',
      '1 actif · 0 en attente · 0 en pause',
    ])
  })

  it('suggests the next decision on the latest dossier waiting for the HQ', () => {
    const text = expectTerminalText(stillText(homeView('http://localhost:8080', demoState())))

    expect(text).toContain('AGIR · VISIBLE EN DIRECT SUR LE SITE')
    expect(text).toContain('Décision du QG : examiner · aventurier n°3')
    expect(text).toContain('curl -sL -d "action=examiner" http://localhost:8080/aventurier/3')
  })

  it('suggests nothing when no dossier waits for a decision', () => {
    const state = demoState()
    const settled = { ...state, accounts: state.accounts.map((account) => ({ ...account, status: 'active' as const })) }

    expect(actionEntries(settled)).toEqual([])
  })
})
