// @vitest-environment node
import { stripVTControlCharacters } from 'node:util'
import { describe, expect, it } from 'vitest'
import { banner, heading, indent, rule, screen, WIDTH } from './layout.ts'

const plain = (lines: readonly string[]) => lines.map((line) => stripVTControlCharacters(line))

describe('layout', () => {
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

  it('joins blocks into one screen ending with a newline', () => {
    expect(screen([['a', 'b'], ['c']])).toBe('a\nb\nc\n')
  })
})
