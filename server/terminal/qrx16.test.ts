// @vitest-environment node
import { stripVTControlCharacters } from 'node:util'
import { describe, expect, it } from 'vitest'
import { demoState, expectTerminalText } from '../testing/terminal.ts'
import { loadFrames } from './animation.ts'
import { bubble, qrx16Parts, qrx16Screen } from './qrx16.ts'

const SITE = 'https://namib.example.org'
const NOW = '2026-12-03T12:00:00.000Z'

describe('qrx16', () => {
  it('frames the text in a speech bubble pointing at the robot', () => {
    expect(bubble('Bonjour Léa').map((line) => stripVTControlCharacters(line))).toEqual([
      '     ╱',
      '╭─────────────╮',
      '│ Bonjour Léa │',
      '╰─────────────╯',
    ])
  })

  it('introduces the robot with its guidance of the day and the live register', () => {
    const { head, frames, tail } = qrx16Parts(SITE, demoState(), NOW, ['a'])

    expect(expectTerminalText(head)).toContain('QrX16 · compagnon de terrain')
    expect(frames).toEqual(['a'])
    expect(expectTerminalText(tail)).toMatch(/Je suis QrX16, le robot compagnon de Léa/)
    expect(stripVTControlCharacters(tail)).toContain('Reste concentré')
    expect(stripVTControlCharacters(tail)).toContain('QG EN DIRECT')
  })

  it('shows the last frame in the still version', () => {
    const frames = loadFrames()
    const text = expectTerminalText(qrx16Screen(SITE, demoState(), NOW, frames))

    expect(text).toContain(frames.at(-1)?.trim().split('\n')[0])
    expect(qrx16Screen(SITE, demoState(), NOW, [])).toContain('QG EN DIRECT')
  })
})
