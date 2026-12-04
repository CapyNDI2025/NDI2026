// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { visibleWidth } from './ansi.ts'
import { sceneFrames, stillFrame } from './3d/scenes.ts'
import { expectTerminalText } from '../testing/terminal.ts'
import { animationParts, composeRows, PANEL_WIDTH, stillText, type View } from './view.ts'

const VIEW: View = {
  subtitle: 'Sous-titre de test',
  panel: ['Titre de l’encart', '', 'Ligne trois'],
  scene: 'robot',
  body: ['Corps de test'],
}

describe('composeRows', () => {
  it('puts the panel left of each scene line, padded to 42 columns', () => {
    const frame = stillFrame('robot')
    const rows = composeRows(['abc'], frame)

    expect(rows).toHaveLength(12)
    expect(rows.every((row) => visibleWidth(row) === 78)).toBe(true)
    expect(rows[0]?.startsWith(`  abc${' '.repeat(PANEL_WIDTH - 5)}`)).toBe(true)
    expect(rows[1]?.startsWith(' '.repeat(PANEL_WIDTH))).toBe(true)
  })
})

describe('stillText', () => {
  it('is a plain terminal screen with subtitle, panel and body', () => {
    const text = expectTerminalText(stillText(VIEW))

    expect(text).toContain('NAMIB FLOW')
    expect(text).toContain('Sous-titre de test')
    expect(text).toContain('Titre de l’encart')
    expect(text).toContain('Corps de test')
  })

  it('does not double the blank line when the body already starts with one', () => {
    const plain = expectTerminalText(stillText({ ...VIEW, body: ['', 'Suite'] }))
    const spaced = expectTerminalText(stillText({ ...VIEW, body: ['Suite'] }))

    expect(plain).toBe(spaced)
    expect(plain).not.toMatch(/\n\n\n\s*Suite/)
  })
})

describe('animationParts', () => {
  it('gives the head, 12 frames of 12 lines and the tail', () => {
    const parts = animationParts(VIEW)

    expect(parts.frames).toHaveLength(12)
    expect(parts.frames.every((frame) => frame.split('\n').length === 12)).toBe(true)
    expect(parts.head).toContain('NAMIB FLOW')
    expect(parts.tail).toContain('Corps de test')
  })

  it('ends on the same text as the still version', () => {
    const parts = animationParts(VIEW)
    const last = composeRows(VIEW.panel, sceneFrames('robot').at(-1) ?? []).join('\n')

    expect(parts.frames.at(-1)).toBe(last)
    expect(stillText(VIEW)).toContain(last)
  })
})
