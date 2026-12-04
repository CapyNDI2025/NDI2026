// @vitest-environment node
import { stripVTControlCharacters } from 'node:util'
import { describe, expect, it } from 'vitest'
import { banner, fit, gauge, heading, indent, noticeBlock, rule, screen, tableRow, WIDTH, wrap } from './layout.ts'

const plain = (lines: readonly string[]) => lines.map((line) => stripVTControlCharacters(line))

describe('layout frame', () => {
  it('draws a full-width banner with the title left and the subtitle right', () => {
    const [top, middle, bottom] = plain(banner('NAMIB FLOW', 'Station QG'))

    expect(top).toBe(`╭${'─'.repeat(WIDTH - 2)}╮`)
    expect(middle).toMatch(/^│ NAMIB FLOW +Station QG │$/)
    expect(middle).toHaveLength(WIDTH)
    expect(bottom).toBe(`╰${'─'.repeat(WIDTH - 2)}╯`)
  })

  it('keeps at least one space between an oversized title and subtitle', () => {
    const [, middle] = plain(banner('T'.repeat(60), 'S'.repeat(30)))

    expect(middle).toContain(`${'T'.repeat(60)} ${'S'.repeat(30)}`)
  })

  it('renders rules, headings and indented blocks', () => {
    expect(stripVTControlCharacters(rule())).toBe('─'.repeat(WIDTH))
    expect(stripVTControlCharacters(heading('Commandes'))).toBe('▌ COMMANDES')
    expect(indent(['a', '', 'b'])).toEqual(['  a', '', '  b'])
  })

  it('opens a body with the indented notice and a blank line, or with nothing', () => {
    expect(noticeBlock(['Perso créé.'])).toEqual(['  Perso créé.', ''])
    expect(noticeBlock([])).toEqual([])
  })

  it('pads each table cell to its column and leaves the last one free', () => {
    expect(tableRow(['N°', 'NOM', 'RANG'], [4, 6])).toBe('N°  NOM   RANG')
  })

})

describe('layout text', () => {
  it('joins blocks into one screen ending with a newline', () => {
    expect(screen([['a', 'b'], ['c']])).toBe('a\nb\nc\n')
  })

  it('truncates long text with an ellipsis', () => {
    expect(fit('Namib', 10)).toBe('Namib')
    expect(fit('Désert du Namib', 7)).toBe('Désert…')
  })

  it('wraps words within the width and truncates a single oversized word', () => {
    expect(wrap('  Rallume les deux relais  puis rentre au camp ', 16)).toEqual(['Rallume les deux', 'relais puis', 'rentre au camp'])
    expect(wrap(`a ${'x'.repeat(12)}`, 5)).toEqual(['a', 'xxxx…'])
    expect(wrap('xxxxxxxxxxx', 5)).toEqual(['xxxx…'])
    expect(wrap('   ', 10)).toEqual([])
  })

  it('draws a clamped gauge of the requested width', () => {
    expect(stripVTControlCharacters(gauge(50, 10, 'mint'))).toBe('█████░░░░░')
    expect(stripVTControlCharacters(gauge(140, 4, 'mint'))).toBe('████')
    expect(stripVTControlCharacters(gauge(-5, 4, 'mint'))).toBe('░░░░')
  })
})
