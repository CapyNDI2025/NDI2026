// @vitest-environment node
import { stripVTControlCharacters } from 'node:util'
import { describe, expect, it } from 'vitest'
import { curlCommand, menuLines, SCREENS } from './menu.ts'

describe('menu', () => {
  it('builds read and write curl commands for the site', () => {
    expect(curlCommand('https://namib.example.org', { label: 'Accueil', path: '' })).toBe('curl -sL https://namib.example.org')
    expect(curlCommand('http://localhost:8080', { label: 'Agir', path: '/x', form: 'a=b' })).toBe(
      'curl -sL -d "a=b" http://localhost:8080/x',
    )
  })

  it('lists each entry as a label followed by its indented command', () => {
    const lines = menuLines('http://localhost:8080', SCREENS).map((line) => stripVTControlCharacters(line))

    expect(lines).toEqual(['▸ Revenir à cet accueil', '  curl -sL http://localhost:8080'])
  })
})
