// @vitest-environment node
import { stripVTControlCharacters } from 'node:util'
import { describe, expect, it } from 'vitest'
import { demoState, expectTerminalText } from '../testing/terminal.ts'
import { homeScreen, liveSummary } from './home.ts'

describe('homeScreen', () => {
  it('names the app, states its purpose in three lines and lists the commands', () => {
    const text = expectTerminalText(homeScreen('https://namib.example.org', demoState()))

    expect(text).toContain('NAMIB FLOW')
    expect(text).toContain('121 jours seule dans le désert du Namib')
    expect(text).toContain('QG Star Command')
    expect(text).toContain('mêmes données que le site')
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
})
