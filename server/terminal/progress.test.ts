// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { AccountStatus } from '../../src/features/account-lifecycle/types.ts'
import type { CardId } from '../../src/features/namib-flow/types.ts'
import { cardRun, eveningRun, finishedRun, outingRun } from '../testing/terminal-runs.ts'
import { canPlay, incidentSummary, scoreLine, stepShort, stepTitle } from './progress.ts'

const STORM = { type: 'storm', mistakes: 0, device: null } as const

describe('canPlay', () => {
  it.each<readonly [AccountStatus, boolean]>([
    ['active', true],
    ['closure_scheduled', true],
    ['submitted', false],
    ['in_review', false],
    ['paused', false],
    ['rejected', false],
    ['closed', false],
  ])('%s → %s', (status, expected) => {
    expect(canPlay(status)).toBe(expected)
  })
})

describe('stepShort and stepTitle', () => {
  it.each<readonly [CardId, string, string]>([
    ['health-check', 'Santé', 'Étape 1/6 · Bilan santé matinal'],
    ['camp-maintenance', 'Camp', 'Étape 2/6 · Maintenance camp & survie'],
    ['expedition-select', 'Choix sortie', 'Étape 3/6'],
    ['pack-check', 'Paquetage', 'Étape 4/6'],
    ['go-no-go', 'GO/NO-GO', 'Étape 5/6'],
    ['raid-cockpit', 'En sortie', 'Étape 6/6'],
  ])('names the morning step %s', (card, short, title) => {
    const run = cardRun(card)

    expect(stepShort(run)).toBe(short)
    expect(stepTitle(run)).toContain(title)
  })

  it('puts the phase before the card once the morning is over', () => {
    expect([stepShort(outingRun()), stepTitle(outingRun())]).toEqual(['En sortie', 'Sortie · Reconnaissance 3h'])
    expect([stepShort(outingRun(STORM)), stepTitle(outingRun(STORM))]).toEqual(['Imprévu !', 'Imprévu · tempête de sable'])
    expect([stepShort(eveningRun('success')), stepTitle(eveningRun('success'))]).toEqual(['Soirée', 'Fin de journée'])
    expect([stepShort(finishedRun()), stepTitle(finishedRun())]).toEqual(['Terminée', 'Mission accomplie'])
  })
})

describe('incidentSummary', () => {
  it('names the incident and counts its mistakes out of two', () => {
    expect(incidentSummary({ ...STORM, mistakes: 1 })).toBe('tempête de sable · erreurs 1/2')
  })
})

describe('scoreLine', () => {
  it('gives the score and the rank', () => {
    expect(scoreLine(cardRun('health-check'))).toBe('Score 0 · Bleu du désert')
    expect(scoreLine(finishedRun({ points: 100, incidentsHandled: 2, daysLived: 7 }))).toBe('Score 165 · Pisteur')
  })
})
