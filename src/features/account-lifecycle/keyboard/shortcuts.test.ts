import { describe, expect, it } from 'vitest'
import { IDLE, SEQUENCE_TIMEOUT_MS, SHORTCUTS, isTypingTarget, step } from './shortcuts.ts'
import type { SequenceState } from './shortcuts.ts'

function html(markup: string): HTMLElement {
  const host = document.createElement('div')
  host.innerHTML = markup
  return host.firstElementChild as HTMLElement
}

const armed = (at: number): SequenceState => ({ gAt: at })

describe('step', () => {
  it.each([
    ['?', 'open-help'],
    ['/', 'focus-search'],
    ['i', 'focus-inbox'],
    ['Escape', 'close-help'],
  ])('maps %s to %s without a sequence', (key, action) => {
    expect(step(IDLE, key, 0)).toEqual({ state: IDLE, action })
  })

  it('ignores unknown keys', () => {
    expect(step(IDLE, 'x', 0)).toEqual({ state: IDLE, action: null })
  })

  it('arms the sequence on g', () => {
    expect(step(IDLE, 'g', 50)).toEqual({ state: armed(50), action: null })
  })

  it.each([
    ['c', 'go-cockpit'],
    ['v', 'go-voyage'],
    ['m', 'go-montre'],
    ['q', 'go-hq'],
    ['a', 'go-acces'],
    ['e', 'go-equipement'],
    ['j', 'go-log'],
  ])('completes g then %s within the delay', (key, action) => {
    expect(step(armed(0), key, SEQUENCE_TIMEOUT_MS)).toEqual({ state: IDLE, action })
  })

  it('drops an expired sequence and treats the key as fresh', () => {
    expect(step(armed(0), 'c', SEQUENCE_TIMEOUT_MS + 1)).toEqual({ state: IDLE, action: null })
    expect(step(armed(0), 'i', SEQUENCE_TIMEOUT_MS + 1).action).toBe('focus-inbox')
  })

  it('cancels the sequence on an unrelated key, which still acts alone', () => {
    expect(step(armed(0), 'i', 10)).toEqual({ state: IDLE, action: 'focus-inbox' })
  })

  it('restarts the sequence on a second g', () => {
    expect(step(armed(0), 'g', 10)).toEqual({ state: armed(10), action: null })
  })

  it('lists every action once in the help table', () => {
    expect(new Set(SHORTCUTS.map((shortcut) => shortcut.action)).size).toBe(SHORTCUTS.length)
  })
})

describe('isTypingTarget', () => {
  it.each(['<input>', '<textarea></textarea>', '<select></select>', '<div contenteditable="true"></div>', '<div contenteditable=""></div>'])(
    'treats %s as typing',
    (markup) => {
      expect(isTypingTarget(html(markup))).toBe(true)
    },
  )

  it('treats the children of an editable zone as typing', () => {
    expect(isTypingTarget(html('<div contenteditable="true"><b>x</b></div>').firstElementChild)).toBe(true)
  })

  it.each(['<button></button>', '<div contenteditable="false"></div>', '<div></div>'])('lets %s through', (markup) => {
    expect(isTypingTarget(html(markup))).toBe(false)
  })

  it('lets non-elements through', () => {
    expect(isTypingTarget(null)).toBe(false)
    expect(isTypingTarget(document)).toBe(false)
  })
})
