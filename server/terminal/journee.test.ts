// @vitest-environment node
import { stripVTControlCharacters } from 'node:util'
import { describe, expect, it } from 'vitest'
import { injectAlert } from '../../src/features/namib-flow/alerts.ts'
import type { Account, AccountStatus } from '../../src/features/account-lifecycle/types.ts'
import type { CardId } from '../../src/features/namib-flow/types.ts'
import type { IncidentType, RunState } from '../game/types.ts'
import { RUN_ISO } from '../testing/game.ts'
import { demoState, expectTerminalText } from '../testing/terminal.ts'
import { cardRun, eveningRun, finishedRun, leaRun, outingRun } from '../testing/terminal-runs.ts'
import type { SceneId } from './3d/scenes.ts'
import { requireAccount } from './dossiers.ts'
import { gameNotice, journeeView, liveOnSite, sceneForRun, waitingReason } from './journee.ts'
import { stillText } from './view.ts'

const SITE = 'https://namib.example.org'
const STATE = demoState()

function lea(patch: Partial<Account> = {}): Account {
  return { ...requireAccount(STATE, 'demo-member'), ...patch }
}

function screen(run: RunState | null, account: Account = lea(), notice: readonly string[] = []): string {
  return expectTerminalText(stillText(journeeView(SITE, STATE, account, run, notice)))
}

describe('sceneForRun', () => {
  it.each<readonly [IncidentType, SceneId]>([
    ['snake', 'snake'],
    ['storm', 'storm'],
    ['heatstroke', 'sun'],
    ['battery', 'antenna'],
    ['deadman', 'beacon'],
  ])('shows the %s incident first', (type, scene) => {
    expect(sceneForRun(outingRun({ type, mistakes: 0, device: type === 'battery' ? 'qrx16' : null }))).toBe(scene)
  })

  it.each<readonly [CardId, SceneId]>([
    ['health-check', 'flask'],
    ['camp-maintenance', 'solar'],
    ['expedition-select', 'backpack'],
    ['pack-check', 'backpack'],
    ['go-no-go', 'beacon'],
  ])('shows the morning step %s', (card, scene) => {
    expect(sceneForRun(cardRun(card))).toBe(scene)
  })

  it('shows the phase, then a morning alert', () => {
    expect(sceneForRun(outingRun())).toBe('rover')
    expect(sceneForRun(eveningRun('success'))).toBe('moon-tent')
    expect(sceneForRun(finishedRun())).toBe('helicopter')
    expect(sceneForRun(cardRun('health-check', injectAlert(leaRun().mission, 'heatstroke', RUN_ISO)))).toBe('sun')
  })
})

describe('gameNotice', () => {
  it('paints an accepted action in green and a refusal in red, wrapped at 76 columns', () => {
    const [ok] = gameNotice('Carte validée.', true)
    const refused = gameNotice(`Pas maintenant : ${'étape '.repeat(20)}`, false)

    expect(ok).toContain('\u001b[38;5;121m')
    expect(refused.length).toBeGreaterThan(1)
    expect(refused.every((line) => line.includes('\u001b[38;5;203m'))).toBe(true)
    expect(refused.map((line) => stripVTControlCharacters(line).length).every((width) => width <= 76)).toBe(true)
  })
})

describe('liveOnSite', () => {
  it('points at the live page of the site, in green', () => {
    const lines = liveOnSite(SITE)

    expect(lines[0]).toContain('\u001b[38;5;121m')
    expect(lines.map((line) => stripVTControlCharacters(line))).toEqual(['Le site l’affiche déjà en direct :', `${SITE}/acces`])
  })
})

describe('waitingReason', () => {
  it.each<readonly [AccountStatus, string]>([
    ['closed', 'Dossier fermé'],
    ['rejected', 'Dossier refusé'],
    ['submitted', 'pas de mission tant que le QG ne l’a pas validé'],
    ['in_review', 'Dossier en attente du QG'],
    ['paused', 'Dossier en pause'],
  ])('explains why a %s dossier does not play', (status, reason) => {
    expect(waitingReason(lea({ status }))).toContain(reason)
  })
})

describe('journeeView', () => {
  it('lays out the day of an adventurer who plays', () => {
    const text = screen(leaRun(), lea(), gameNotice('Perso créé.', true))

    expect(text).toContain('Léa Martin · Jour 1/7')
    expect(text).toContain('LÉA MARTIN')
    expect(text).toContain('Atout : un palier de plus')
    expect(text).toContain('Score 0 · Bleu du désert')
    expect(text).toMatch(/\n {2}Perso créé\.\n\n {2}\[o_o\] QrX16\n {2}« /)
    expect(text).toContain('QUE FAIRE MAINTENANT')
    expect(text).toContain(`curl -sL -d "action=sante&fatigue=frais&hydratation=bonne" \\\n      ${SITE}/aventurier/1/journee`)
    expect(text).toContain('DERNIERS ÉVÉNEMENTS')
    expect(text).toContain('• Jour 1/7 : arrivée au camp de base.')
    expect(text).toContain('COMMANDES')
  })

  it('has QrX16 speak its own line in the evening, and stay silent once the mission is over', () => {
    const evening = screen(eveningRun('success'))
    expect(evening).toContain('Belle journée. Repose-toi')
    expect(evening).toContain('curl -sL -d "action=dormir"')
    const over = screen(finishedRun())
    expect(over).not.toContain('[o_o] QrX16')
    expect(over).toContain('curl -sL -d "action=recommencer"')
  })

  it('shows only the five latest events, each in its tone', () => {
    const base = leaRun()
    const severities = ['info', 'success', 'warning', 'critical', 'info', 'info'] as const
    const events = severities.map((severity, index) => ({ id: `e${index}`, timestamp: RUN_ISO, source: 'system' as const, severity, message: `Événement ${index}` }))
    const text = screen({ ...base, mission: { ...base.mission, events } })

    expect(text).toContain('• Événement 4')
    expect(text).not.toContain('• Événement 5')
  })
})

describe('journeeView of a dossier that does not play', () => {
  it('makes a dossier that does not play wait for the HQ, with the decisions it allows', () => {
    const pending = screen(null, lea({ id: 'demo-pending', status: 'submitted' }))

    expect(pending).toContain('Aventurier n°3 · journée')
    expect(pending).toContain('En attente de prise en charge')
    expect(pending).toContain('DÉCISIONS DU QG')
    expect(pending).toContain(`curl -sL -d "action=examiner" ${SITE}/aventurier/3`)
  })

  it('offers no decision to a closed or refused dossier, and shows the notice', () => {
    const closed = screen(null, lea({ status: 'closed' }), gameNotice(waitingReason(lea({ status: 'closed' })), false))

    expect(closed).toContain('Aventurier n°1 · journée')
    expect(closed).toMatch(/\n {2}Dossier fermé : cet aventurier ne joue plus\.\n/)
    expect(closed).not.toContain('DÉCISIONS DU QG')
    expect(screen(null, lea({ status: 'rejected' }))).toContain('Dossier refusé')
  })
})
