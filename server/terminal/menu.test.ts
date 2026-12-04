// @vitest-environment node
import { stripVTControlCharacters } from 'node:util'
import { describe, expect, it } from 'vitest'
import { expectTerminalText } from '../testing/terminal.ts'
import { commandLines, commandsFooter, curlCommand, menuLines, SCREENS } from './menu.ts'

describe('menu', () => {
  it('builds read and write curl commands for the site', () => {
    expect(curlCommand('https://namib.example.org', { label: 'Accueil', path: '' })).toBe('curl -sL https://namib.example.org')
    expect(curlCommand('http://localhost:8080', { label: 'Agir', path: '/x', form: 'a=b' })).toBe(
      'curl -sL -d "a=b" http://localhost:8080/x',
    )
  })

  it('lists each entry as a label followed by its indented command', () => {
    const lines = menuLines('http://localhost:8080', [{ label: 'Accueil', path: '' }])

    expect(lines.map((line) => stripVTControlCharacters(line))).toEqual(['▸ Accueil', '  curl -sL http://localhost:8080'])
  })

  it('ends every screen with the full command list', () => {
    const footer = expectTerminalText(commandsFooter('https://namib.example.org').join('\n'))

    expect(footer).toContain('COMMANDES')
    for (const entry of SCREENS) expect(footer).toContain(entry.label)
    expect(footer).toContain('curl -sL https://namib.example.org/equipe\n')
    expect(footer).toContain('curl -sL https://namib.example.org/qg\n')
    expect(footer).toContain('curl -sL -d "nom=Ada Lovelace&role=science&jours=7" \\\n      https://namib.example.org/nouveau\n')
    expect(footer).not.toContain('/aventurier/1')
    expect(footer).toContain('curl -sL "https://namib.example.org/?anime"\n')
    expect(footer).toContain('curl -sL "https://namib.example.org/?nocolor"\n')
  })

  it('breaks a command before its URL only when it would overflow 80 columns', () => {
    const entry = { label: 'Refuser', path: '/aventurier/12', form: 'action=refuser&motif=Votre motif' }

    expect(commandLines('https://qg.fr', entry)).toEqual(['curl -sL -d "action=refuser&motif=Votre motif" https://qg.fr/aventurier/12'])
    expect(commandLines('https://station-qg.namib.example.org', entry)).toEqual([
      'curl -sL -d "action=refuser&motif=Votre motif" \\',
      '  https://station-qg.namib.example.org/aventurier/12',
    ])
  })
})
