// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { makeAccount, makeState } from '../../src/test/lifecycle-fixtures.ts'
import type { AccountStatus } from '../../src/features/account-lifecycle/types.ts'
import { memoryRuns, playerAccount, RUN_NOW, runFor } from '../testing/game.ts'
import { MAX_RUNS } from './schema.ts'
import { activeAccountIds, createGameService } from './service.ts'
import type { RunState } from './types.ts'

/** Service neuf sur une base qui contient déjà ces parties (la plus ancienne en premier). */
function serviceWith(runs: readonly RunState[]) {
  const { db, repository } = memoryRuns()
  runs.forEach((run, index) => repository.save(run, index + 1))
  return { db, repository, game: createGameService(repository) }
}

/** Partie en sortie avec un imprévu serpent en cours : toute commande autre que `acquitter` est une erreur. */
function inIncident(accountId: string): RunState {
  const run = runFor(accountId)
  return { ...run, phase: 'outing', incident: { type: 'snake', mistakes: 0, device: null } }
}

describe('activeAccountIds', () => {
  it('ne garde que les comptes actifs ou avec une fermeture programmée', () => {
    const statuses: readonly AccountStatus[] = ['submitted', 'in_review', 'paused', 'active', 'closure_scheduled', 'rejected', 'closed']
    const accounts = statuses.map((status) => makeAccount({ id: status, status }))

    expect([...activeAccountIds(makeState({ accounts }))].toSorted()).toEqual(['active', 'closure_scheduled'])
  })
})

describe('createGameService', () => {
  it('relit les parties de la base au démarrage', () => {
    const { game } = serviceWith([runFor('a'), runFor('b')])

    expect(game.all().map((run) => run.accountId)).toEqual(['a', 'b'])
    expect(game.find('a')?.accountId).toBe('a')
    expect(game.find('inconnu')).toBeNull()
  })

  it('preview renvoie le jour 1 de la demande sans rien enregistrer', () => {
    const { db, game } = serviceWith([])

    const run = game.preview(playerAccount('p', 3, 'medic'), RUN_NOW)

    expect(run).toMatchObject({ accountId: 'p', role: 'medic', day: 1, totalDays: 3 })
    expect(game.find('p')).toBeNull()
    expect(db.prepare('SELECT COUNT(*) AS n FROM expedition_runs').get()?.n).toBe(0)
  })

  it('une mission plus courte qu’un jour dure un jour', () => {
    const { game } = serviceWith([])

    expect(game.preview(playerAccount('p', 0), RUN_NOW).totalDays).toBe(1)
  })

  it('play crée la partie puis la fait avancer, en mémoire et en base', () => {
    const { repository, game } = serviceWith([])
    const account = playerAccount('p', 3)

    const first = game.play(account, { kind: 'sante', fatigue: 'fresh', hydration: 'good' }, RUN_NOW)
    expect(first.accepted).toBe(true)
    expect(game.find('p')).toEqual(first.run)
    expect(repository.all()).toHaveLength(1)

    const second = game.play(account, { kind: 'valider' }, RUN_NOW + 1000)
    expect(second.run).not.toEqual(first.run)
    expect(game.find('p')).toEqual(second.run)
    expect(repository.all()[0]?.mission.updatedAt).toBe(second.run.mission.updatedAt)
    expect(second.run.totalDays).toBe(3)
  })

  it('enregistre un refus qui compte une erreur', () => {
    const { repository, game } = serviceWith([inIncident('p')])

    const result = game.play(playerAccount('p'), { kind: 'avancer' }, RUN_NOW)

    expect(result.accepted).toBe(false)
    expect(game.find('p')?.incident?.mistakes).toBe(1)
    expect(repository.all()[0]?.incident?.mistakes).toBe(1)
  })

  it('n’enregistre pas un refus qui ne change rien', () => {
    const { repository, game } = serviceWith([runFor('p')])
    const before = repository.all()

    const result = game.play(playerAccount('p'), { kind: 'dormir' }, RUN_NOW)

    expect(result.accepted).toBe(false)
    expect(result.run).toBe(game.find('p'))
    expect(repository.all()).toEqual(before)
  })

  it('hq renvoie null sans partie et n’en crée pas', () => {
    const { game } = serviceWith([])

    expect(game.hq('p', 'ravitailler', RUN_NOW)).toBeNull()
    expect(game.find('p')).toBeNull()
  })

  it('hq enregistre une intervention acceptée et pas un refus', () => {
    const { repository, game } = serviceWith([inIncident('p')])

    expect(game.hq('p', 'ravitailler', RUN_NOW)?.accepted).toBe(true)
    expect(repository.all()[0]?.hqUsed.resupply).toBe(true)
    const again = game.hq('p', 'ravitailler', RUN_NOW)
    expect(again?.accepted).toBe(false)
    expect(again?.run).toBe(game.find('p'))
  })

  it('une création au plafond suit l’éviction de la base', () => {
    const runs = Array.from({ length: MAX_RUNS }, (_, index) => runFor(`a-${index}`))
    const { game } = serviceWith(runs)

    game.play(playerAccount('newcomer'), { kind: 'valider' }, RUN_NOW)

    expect(game.all()).toHaveLength(MAX_RUNS)
    expect(game.find('a-0')).toBeNull()
    expect(game.find('newcomer')).not.toBeNull()
    expect(game.find('a-1')).not.toBeNull()
  })

  it('prune efface les parties des comptes non actifs ou absents, en mémoire et en base', () => {
    const { repository, game } = serviceWith([runFor('keep'), runFor('closed'), runFor('missing')])

    game.prune(new Set(['keep']))

    expect(game.all().map((run) => run.accountId)).toEqual(['keep'])
    expect(repository.all().map((run) => run.accountId)).toEqual(['keep'])
    game.prune(new Set())
    expect(game.all()).toEqual([])
  })
})
