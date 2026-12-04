// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import type { RunState } from '../game/types.ts'
import { demoState, expectTerminalText } from '../testing/terminal.ts'
import { crowdedState, finishedRun, leaRun, outingRun } from '../testing/terminal-runs.ts'
import { gameNotice } from './journee.ts'
import { qgView } from './qg.ts'
import { stillText } from './view.ts'

const SITE = 'https://namib.example.org'

function room(runs: readonly RunState[], state: LifecycleState = demoState(), notice: readonly string[] = []): string {
  return expectTerminalText(stillText(qgView(SITE, state, runs, notice)))
}

describe('qgView', () => {
  it('stays calm without any run', () => {
    const text = room([])

    expect(text).toContain('Salle du QG')
    expect(text).toContain('0 partie(s) en cours')
    expect(text).toContain('0 imprévu(s) actif(s)')
    expect(text).toContain('Aucun imprévu en cours : le désert est calme.')
    expect(text).toContain('Aucune partie pour l’instant : créez votre perso avec /nouveau.')
    expect(text).not.toContain('action=ravitailler')
  })

  it('lists live incidents, with the helicopter only while it is free that day', () => {
    const storm = outingRun({ type: 'storm', mistakes: 1, device: null })
    const snake = { ...outingRun({ type: 'snake', mistakes: 0, device: null }), accountId: 'demo-paused', hqUsed: { resupply: true, helico: true } }
    const done = { ...finishedRun(), accountId: 'demo-pending' }
    const text = room([storm, snake, done, { ...leaRun(), accountId: 'parti-depuis' }], demoState(), gameNotice('Largage du QG reçu.', true))

    expect(text).toMatch(/\n {2}Largage du QG reçu\.\n\n▌ IMPRÉVUS EN COURS\n/)
    expect(text).toContain('2 partie(s) en cours')
    expect(text).toContain('2 en sortie')
    expect(text).toContain('2 imprévu(s) actif(s)')
    expect(text).toContain('n°1 Léa Martin · tempête de sable · erreurs 1/2')
    expect(text).toContain(`curl -sL -d "action=helico&aventurier=1" ${SITE}/qg`)
    expect(text).toContain('n°2 Inès Roux · serpent · erreurs 0/2')
    expect(text).not.toContain('aventurier=2" ')
    expect(text).toContain(`curl -sL -d "action=ravitailler&aventurier=1" ${SITE}/qg`)
    expect(text).not.toContain('action=ravitailler&aventurier=3')
  })

  it('ranks the ten best scores first and suggests three resupplies at most', () => {
    const state = crowdedState(12, (index) => `Joueur ${index}`)
    const runs = Array.from({ length: 12 }, (_, index) => {
      const run = leaRun({ accountId: `extra-${index}`, day: 2 })
      return { ...run, stats: { ...run.stats, points: index * 10 } }
    })
    const text = room(runs, state)

    expect(text).toMatch(/N° +AVENTURIER +JOUR +SCORE +RANG\n +15 +Joueur 11 +2\/7 +110 +Éclaireur\n +14 +Joueur 10 /)
    const board = text.slice(text.indexOf('CLASSEMENT'), text.indexOf('INTERVENTIONS'))
    expect(board).toContain('Joueur 2 ')
    expect(board).not.toMatch(/Joueur [01] /)
    expect(text.match(/action=ravitailler/g)).toHaveLength(3)
  })
})
