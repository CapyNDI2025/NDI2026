// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { expectTerminalText } from '../testing/terminal.ts'
import { messageView, refused, withCommands } from './message.ts'
import { stillText } from './view.ts'

const SITE = 'https://namib.example.org'

describe('messageView', () => {
  it('wraps the lines into the panel, next to the antenna by default', () => {
    const view = messageView('Erreur', ['mot '.repeat(30), '', 'fin'])

    expect(view.scene).toBe('antenna')
    expect(view.body).toEqual([])
    expect(view.panel[0]).toBe('')
    expect(view.panel.length).toBeGreaterThan(3)
    expect(view.panel).toContain('')
    expectTerminalText(stillText(view))
  })

  it('keeps at most 12 panel lines and honours tone and scene', () => {
    const view = messageView('Trop long', Array.from({ length: 30 }, (_, i) => `ligne ${i}`), 'mint', 'storm')

    expect(view.panel).toHaveLength(12)
    expect(view.scene).toBe('storm')
    expect(view.panel[1]).toContain('\u001b[')
  })
})

describe('withCommands', () => {
  it('appends the command list after the existing body', () => {
    const view = withCommands({ ...messageView('Ok', ['a']), body: ['avant'] }, SITE)

    expect(view.body[0]).toBe('avant')
    expect(expectTerminalText(stillText(view))).toContain('COMMANDES')
    expect(view.body.join('\n')).toContain(SITE)
  })
})

describe('refused', () => {
  it('pairs the status with a view that lists the commands', () => {
    const rendered = refused(SITE, 405, ['Méthode refusée'])

    expect(rendered.status).toBe(405)
    expect(expectTerminalText(stillText(rendered.view))).toContain('Transmission refusée')
    expect(rendered.view.body.join('\n')).toContain('COMMANDES')
  })
})
