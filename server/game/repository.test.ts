// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { buildAlert } from '../../src/features/namib-flow/logic.ts'
import { migrate } from '../db/database.ts'
import { LIFECYCLE_MIGRATIONS } from '../lifecycle/repository.ts'
import { lateRun, memoryRuns, RUN_ISO, runFor, storedRunCount } from '../testing/game.ts'
import { createRunRepository } from './repository.ts'
import { GAME_MIGRATIONS, KEPT_EVENTS, MAX_RUNS, packRun, unpackRun } from './schema.ts'
import type { RunState } from './types.ts'

/** Écrit une ligne brute, sans passer par le dépôt (contenu illisible ou d'un autre compte). */
function insertRaw({ db }: ReturnType<typeof memoryRuns>, accountId: string, data: string): void {
  db.prepare('INSERT INTO expedition_runs (account_id, day, updated_at, data) VALUES (?, 1, 2, ?)').run(accountId, data)
}

/** Ce que la base doit rendre : journal tronqué à 8 événements, identifiants raccourcis à 12 caractères. */
function truncated(run: RunState): RunState {
  const events = run.mission.events.slice(0, KEPT_EVENTS).map((event) => ({ ...event, id: event.id.slice(0, 12) }))
  return { ...run, mission: { ...run.mission, events } }
}

describe('migrations de partie', () => {
  it('applique l’id 101 une seule fois et cohabite avec celles du cycle de vie', () => {
    const { db } = memoryRuns()
    migrate(db, LIFECYCLE_MIGRATIONS)
    createRunRepository(db)
    createRunRepository(db)

    const ids = db.prepare('SELECT id FROM schema_migrations ORDER BY id').all().map((row) => Number(row.id))
    expect(GAME_MIGRATIONS.map((migration) => migration.id)).toEqual([101])
    expect(ids.filter((id) => id === 101)).toHaveLength(1)
    expect(ids).toEqual([...LIFECYCLE_MIGRATIONS.map((migration) => migration.id), 101].toSorted((a, b) => a - b))
  })
})

describe('createRunRepository', () => {
  it('rend une base vide sans partie', () => {
    expect(memoryRuns().repository.all()).toEqual([])
  })

  it('restitue une partie neuve à l’identique', () => {
    const { repository } = memoryRuns()
    const run = runFor('account-1', 'medic')
    repository.save(run, 10)

    expect(repository.all()).toEqual([truncated(run)])
  })

  it('tronque le journal à 8 événements et reste fidèle sinon', () => {
    const { repository } = memoryRuns()
    const run = lateRun('account-late', 12)
    repository.save(run, 10)

    const [loaded] = repository.all()
    expect(loaded?.mission.events).toHaveLength(KEPT_EVENTS)
    expect(loaded).toEqual(truncated(run))
  })

  it('met à jour la ligne existante sans la dupliquer (upsert)', () => {
    const { db, repository } = memoryRuns()
    repository.save(runFor('account-1'), 10)
    repository.save({ ...runFor('account-1'), day: 3 }, 20)

    expect(storedRunCount(db)).toBe(1)
    expect(repository.all().map((run) => run.day)).toEqual([3])
    expect(db.prepare('SELECT day, updated_at FROM expedition_runs').get()).toMatchObject({ day: 3, updated_at: 20 })
  })

  it('trie les parties de la moins à la plus récemment jouée', () => {
    const { repository } = memoryRuns()
    repository.save(runFor('b'), 20)
    repository.save(runFor('a'), 10)
    repository.save(runFor('c'), 30)

    expect(repository.all().map((run) => run.accountId)).toEqual(['a', 'b', 'c'])
  })

  it('évince la moins récemment mise à jour à la 201e nouvelle partie : 200 restent', () => {
    const { db, repository } = memoryRuns()
    for (let index = 0; index < MAX_RUNS; index += 1) repository.save(runFor(`a-${index}`), 100 + index)
    repository.save(runFor('a-0'), 500)
    expect(storedRunCount(db)).toBe(MAX_RUNS)

    repository.save(runFor('newcomer'), 1)

    const ids = repository.all().map((run) => run.accountId)
    expect(ids).toHaveLength(MAX_RUNS)
    expect(ids).toContain('newcomer')
    expect(ids).not.toContain('a-1')
    expect(ids).toContain('a-0')
  })

  it('supprime une partie', () => {
    const { db, repository } = memoryRuns()
    repository.save(runFor('a'), 1)
    repository.remove('a')
    repository.remove('inconnue')

    expect(storedRunCount(db)).toBe(0)
  })

  it.each([
    ['du JSON cassé', '{'],
    ['une forme invalide', '{"version":2}'],
  ])('ignore, supprime et signale une ligne illisible (%s)', (_label, data) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const runs = memoryRuns()
    const { db, repository } = runs
    repository.save(runFor('good'), 1)
    insertRaw(runs, 'bad', data)

    expect(repository.all().map((run) => run.accountId)).toEqual(['good'])
    expect(warn).toHaveBeenCalledWith('[game] partie illisible recréée', 'bad')
    expect(storedRunCount(db)).toBe(1)
  })

  it('refuse une ligne dont le contenu appartient à un autre compte', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const runs = memoryRuns()
    insertRaw(runs, 'mine', JSON.stringify(packRun(runFor('other'))))

    expect(runs.repository.all()).toEqual([])
    expect(warn).toHaveBeenCalledOnce()
  })

  it('garde une ligne sous 4096 octets pour une mission de 30 jours', () => {
    const { db, repository } = memoryRuns()
    repository.save(lateRun('account-late', 12), 1)

    const size = Number(db.prepare('SELECT LENGTH(CAST(data AS BLOB)) AS n FROM expedition_runs').get()?.n)
    expect(size).toBeGreaterThan(0)
    expect(size).toBeLessThan(4096)
  })
})

describe('packRun et unpackRun', () => {
  it('forme compacte sans perte, alerte active comprise', () => {
    const run = lateRun('a')
    const withAlert = { ...run, mission: { ...run.mission, activeAlert: buildAlert('storm', RUN_ISO) } }

    expect(unpackRun(JSON.parse(JSON.stringify(packRun(withAlert))))).toEqual(truncated(withAlert))
  })

  it('relit une alerte au type inconnu sans modèle, et une alerte absente ou illisible comme absente', () => {
    const packed = packRun(lateRun('a'))
    const mission = packed.mission as Record<string, unknown>
    const odd = unpackRun({ ...packed, mission: { ...mission, activeAlert: { id: 'x', type: 'meteor' } } })
    expect(odd?.mission.activeAlert).toEqual({ id: 'x', type: 'meteor' })
    expect(unpackRun({ ...packed, mission: { ...mission, activeAlert: 'oups' } })?.mission.activeAlert).toBeNull()
  })

  it('complète une mission sans jour avec le matin du jour 1', () => {
    const packed = packRun(runFor('a'))
    const { dayNumber: _day, ...mission } = packed.mission as Record<string, unknown>

    expect(unpackRun({ ...packed, mission })?.mission.dayNumber).toBe(1)
  })

  it.each([
    ['null', null],
    ['graine non numérique', { seed: 'x', mission: {} }],
    ['graine infinie', { seed: Infinity, mission: {} }],
    ['version différente', { ...packRun(runFor('a')), version: 2 }],
    ['champ manquant', { ...packRun(runFor('a')), role: undefined }],
    ['mauvais type de champ', { ...packRun(runFor('a')), day: '3' }],
    ['phase inconnue', { ...packRun(runFor('a')), phase: 'sieste' }],
    ['journal non tableau', { ...packRun(runFor('a')), mission: { events: 'x' } }],
    ['mission non objet', { ...packRun(runFor('a')), mission: [] }],
    ['sans graine', { mission: {} }],
    ['sans mission', { seed: 1 }],
  ])('renvoie null pour une donnée illisible (%s)', (_label, data) => {
    expect(unpackRun(data)).toBeNull()
  })
})
