// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { clean, padVisible, paint, visibleWidth } from './ansi.ts'

describe('ansi', () => {
  it('wraps text in a 256-colour sequence and resets it', () => {
    expect(paint('dune', 'dune')).toBe('\u001b[38;5;208mdune\u001b[0m')
    expect(paint('QG', 'strong')).toBe('\u001b[1mQG\u001b[0m')
  })

  it('emits nothing for empty text', () => {
    expect(paint('', 'sun')).toBe('')
  })

  it('measures the displayed width without escape codes, accents included', () => {
    expect(visibleWidth(paint('Léa', 'mint'))).toBe(3)
    expect(visibleWidth('╭──╮')).toBe(4)
  })

  it('pads to a displayed width and never truncates', () => {
    expect(padVisible(paint('ab', 'sky'), 4)).toBe(`${paint('ab', 'sky')}  `)
    expect(padVisible('abcdef', 3)).toBe('abcdef')
  })

  it('strips control characters so user input cannot drive the terminal', () => {
    expect(clean('Ada\u001b[2J Love\u0007lace\u009b\r\n')).toBe('Ada[2J Lovelace')
    expect(clean('Léa « Namib » ╭─╮ 𓃰')).toBe('Léa « Namib » ╭─╮ 𓃰')
  })
})
