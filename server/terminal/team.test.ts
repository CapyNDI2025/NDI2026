// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { demoState, expectTerminalText } from '../testing/terminal.ts'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import type { RunState } from '../game/types.ts'
import { crowdedState, eveningRun, leaRun } from '../testing/terminal-runs.ts'
import { teamView } from './team.ts'
import { stillText } from './view.ts'

const SITE = 'https://namib.example.org'

/** Le registre visible, déjà contrôlé : texte brut, 80 colonnes au plus. */
function register(runs: readonly RunState[], state: LifecycleState = demoState()): string {
  return expectTerminalText(stillText(teamView(SITE, state, runs)))
}

describe('teamView', () => {
  it('lists every dossier of the shared register with its status, and a dash without a run', () => {
    const text = register([])

    expect(text).toMatch(/N° +MEMBRE +COMPTE +STATUT +JOUR +ÉTAPE\n/)
    expect(text).toMatch(/ 1 +Léa Martin +lea\.martin +● Compte actif +— +—\n/)
    expect(text).toMatch(/ 2 +Inès Roux +ines\.roux@\S+ +● En pause/)
    expect(text).toMatch(/ 3 +Noé Petit +noe\.petit@\S+ +● En attente du QG +— +—\n/)
    expect(text).toContain('QG EN DIRECT')
    expect(text).not.toContain('plus anciens')
  })

  it('shows the day and the step of each run', () => {
    expect(register([leaRun()])).toMatch(/ 1 +Léa Martin +lea\.martin +● Compte actif +1\/7 +Santé\n/)
    expect(register([eveningRun('success', { day: 3 })])).toMatch(/ 3\/7 +Soirée\n/)
  })

  it('keeps the fifteen most recent rows and sanitises long names', () => {
    const state = crowdedState(17, (index) => `Membre\u001b[31m ${index} au nom vraiment très long`)
    const text = register([], state)

    expect(text).toContain('… et 5 dossiers plus anciens')
    expect(text).toMatch(/20 +Membre\[31m 16 a…/)
    expect(text).not.toContain('Léa Martin')
  })
})
