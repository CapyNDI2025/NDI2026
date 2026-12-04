// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { demoState, expectTerminalText } from '../testing/terminal.ts'
import { crowdedState, eveningRun, leaRun } from '../testing/terminal-runs.ts'
import { teamView } from './team.ts'
import { stillText } from './view.ts'

const SITE = 'https://namib.example.org'

describe('teamView', () => {
  it('lists every dossier of the shared register with its status, and a dash without a run', () => {
    const text = expectTerminalText(stillText(teamView(SITE, demoState(), [])))

    expect(text).toMatch(/N° +MEMBRE +RÔLE +STATUT +JOUR +ÉTAPE\n/)
    expect(text).toMatch(/ 1 +Léa Martin +Exploration +● Compte actif +— +—\n/)
    expect(text).toMatch(/ 2 +Inès Roux +Médecine .+● En pause/)
    expect(text).toMatch(/ 3 +Noé Petit +Science .+● Demande envoyée/)
    expect(text).toContain('QG EN DIRECT')
    expect(text).not.toContain('plus anciens')
  })

  it('shows the day and the step of each run', () => {
    expect(expectTerminalText(stillText(teamView(SITE, demoState(), [leaRun()])))).toMatch(/ 1 +Léa Martin +.+ +1\/7 +Santé\n/)
    expect(expectTerminalText(stillText(teamView(SITE, demoState(), [eveningRun('success', { day: 3 })])))).toMatch(/ 3\/7 +Soirée\n/)
  })

  it('keeps the fifteen most recent rows and sanitises long names', () => {
    const state = crowdedState(17, (index) => `Membre\u001b[31m ${index} au nom vraiment très long`)
    const text = expectTerminalText(stillText(teamView(SITE, state, [])))

    expect(text).toContain('… et 5 dossiers plus anciens')
    expect(text).toMatch(/20 +Membre\[31m 16 au…/)
    expect(text).not.toContain('Léa Martin')
  })
})
