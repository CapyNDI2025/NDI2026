// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { act, autoplay, firstHint, outingRun, stable, startRun } from './game-rules.ts'

describe('game-rules fixtures', () => {
  it('fails loudly on an unreadable command', () => {
    expect(() => act(startRun(), 'action=voler')).toThrow('Commande illisible : action=voler')
  })

  it('stops a game that no longer offers anything, or never ends', () => {
    expect(() => firstHint(startRun(), [])).toThrow('Aucune commande proposée')
    expect(() => autoplay(startRun(), () => ({ form: 'action=dormir' }))).toThrow('Partie sans fin : jour 1, cards, health-check')
  })

  it('blanks the random ids of the journal and of the alert', () => {
    const run = act(outingRun('medic', 'raid-4d', [{ atPct: 45, type: 'snake' }]), 'action=avancer').run
    const twin = act(outingRun('medic', 'raid-4d', [{ atPct: 45, type: 'snake' }]), 'action=avancer').run

    expect(run).not.toEqual(twin)
    expect(stable(run)).toEqual(stable(twin))
    expect(stable(run).mission.activeAlert?.id).toBe('')
  })
})
