// @vitest-environment node
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'
import { ADMIN, LEAD, makeAccount, makeState, NOW } from '../../src/test/lifecycle-fixtures.ts'
import type { Notification } from '../../src/features/account-lifecycle/types.ts'
import { migrate, openDatabase } from '../db/database.ts'
import { CorruptStateError, createLifecycleRepository, LIFECYCLE_MIGRATIONS } from './repository.ts'

const opened: DatabaseSync[] = []

function memoryDb(): DatabaseSync {
  const db = openDatabase(':memory:')
  opened.push(db)
  return db
}

function note(id: string, at: number): Notification {
  return { id, at, kind: 'request_received', accountId: 'account-1', to: [ADMIN.id], subject: id, lines: ['ligne'] }
}

function count(db: DatabaseSync, table: string): number {
  return Number(db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()?.n)
}

const TABLES = ['lifecycle_staff', 'lifecycle_accounts', 'lifecycle_notifications', 'lifecycle_meta']

/** Contenu brut de toutes les tables : preuve qu'une lecture refusée n'a rien modifié. */
function dump(db: DatabaseSync): unknown[] {
  return TABLES.map((table) => db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all())
}

afterEach(() => {
  for (const db of opened.splice(0)) if (db.isOpen) db.close()
})

describe('createLifecycleRepository', () => {
  it('renvoie null sur une base vide', () => {
    expect(createLifecycleRepository(memoryDb()).load()).toBeNull()
  })

  it('restitue exactement l’état sauvegardé', () => {
    const repo = createLifecycleRepository(memoryDb())
    const state = makeState({
      staff: [ADMIN, LEAD],
      accounts: [makeAccount(), makeAccount({ id: 'account-2', status: 'active', updatedAt: NOW + 5 })],
      notifications: [note('n1', NOW), note('n2', NOW + 10)],
      clockOffsetMs: 86_400_000,
    })
    repo.save(state)
    expect(repo.load()).toEqual(state)
  })

  it('trie les notifications par date', () => {
    const repo = createLifecycleRepository(memoryDb())
    repo.save(makeState({ notifications: [note('late', NOW + 10), note('early', NOW)] }))
    expect(repo.load()?.notifications.map((n) => n.id)).toEqual(['early', 'late'])
  })

  it('remplace l’état précédent à chaque sauvegarde', () => {
    const db = memoryDb()
    const repo = createLifecycleRepository(db)
    repo.save(makeState({ notifications: [note('n1', NOW)] }))
    const next = makeState({ accounts: [makeAccount({ id: 'account-9' })] })
    repo.save(next)
    expect(repo.load()).toEqual(next)
    expect(count(db, 'lifecycle_notifications')).toBe(0)
  })

  it('persiste le décalage d’horloge, y compris négatif ou remis à zéro', () => {
    const repo = createLifecycleRepository(memoryDb())
    repo.save(makeState({ clockOffsetMs: 3_600_000 }))
    expect(repo.load()?.clockOffsetMs).toBe(3_600_000)
    repo.save(makeState({ clockOffsetMs: 0 }))
    expect(repo.load()?.clockOffsetMs).toBe(0)
  })

  it.each([
    [
      'JSON corrompu (personnel)',
      "UPDATE lifecycle_staff SET data = 'nul'",
      /lifecycle_staff, ligne « staff-admin » : JSON illisible/,
    ],
    [
      'forme invalide (personnel)',
      `UPDATE lifecycle_staff SET data = '{"id":1}' WHERE id = 'staff-lead'`,
      /lifecycle_staff, ligne « staff-lead » : contenu non conforme/,
    ],
    [
      'JSON corrompu (compte)',
      "UPDATE lifecycle_accounts SET data = '{pas du json'",
      /lifecycle_accounts, ligne « account-1 » : JSON illisible/,
    ],
    [
      'JSON corrompu (notification)',
      "UPDATE lifecycle_notifications SET data = '['",
      /lifecycle_notifications, ligne « n1 » : JSON illisible/,
    ],
    ['horloge illisible', "UPDATE lifecycle_meta SET value = 'abc'", /clé « clock_offset_ms » : nombre attendu/],
    ['horloge absente', 'DELETE FROM lifecycle_meta', /clé « clock_offset_ms » : absente alors que des données existent/],
  ])('refuse un contenu invalide en nommant la ligne, sans rien modifier : %s', (_label, tamper, reason) => {
    const db = memoryDb()
    const repo = createLifecycleRepository(db)
    repo.save(makeState({ notifications: [note('n1', NOW)] }))
    db.exec(tamper)
    const before = dump(db)
    expect(() => repo.load()).toThrow(CorruptStateError)
    expect(() => repo.load()).toThrow(reason)
    expect(dump(db)).toEqual(before)
  })

  it('est atomique : une erreur en cours de sauvegarde ne laisse aucun état partiel', () => {
    const db = memoryDb()
    const repo = createLifecycleRepository(db)
    const initial = makeState({ clockOffsetMs: 42 })
    repo.save(initial)
    const duplicated = makeState({ accounts: [makeAccount({ id: 'dup' }), makeAccount({ id: 'dup' })], clockOffsetMs: 7 })
    expect(() => repo.save(duplicated)).toThrow(/UNIQUE/)
    expect(repo.load()).toEqual(initial)
  })

  it('applique les migrations une seule fois', () => {
    const db = memoryDb()
    createLifecycleRepository(db)
    expect(migrate(db, LIFECYCLE_MIGRATIONS)).toEqual([])
    const repo = createLifecycleRepository(db)
    repo.save(makeState())
    expect(createLifecycleRepository(db).load()).toEqual(makeState())
  })
})
