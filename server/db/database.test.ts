// @vitest-environment node
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, describe, expect, it } from 'vitest'
import { type Migration, migrate, openDatabase, transaction } from './database.ts'

const opened: DatabaseSync[] = []
const tempDirs: string[] = []

function memoryDb(): DatabaseSync {
  const db = openDatabase(':memory:')
  opened.push(db)
  return db
}

afterEach(() => {
  for (const db of opened.splice(0)) if (db.isOpen) db.close()
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function pragma(db: DatabaseSync, name: string): unknown {
  return Object.values(db.prepare(`PRAGMA ${name}`).get() ?? {})[0]
}

function tableNames(db: DatabaseSync): string[] {
  return db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .all()
    .map((row) => String(row.name))
}

const create = (id: number, table: string): Migration => ({
  id,
  name: `create_${table}`,
  sql: `CREATE TABLE ${table} (id INTEGER PRIMARY KEY)`,
})

describe('openDatabase', () => {
  it('active foreign_keys et busy_timeout sur une base en mémoire', () => {
    const db = memoryDb()
    expect(pragma(db, 'foreign_keys')).toBe(1)
    expect(pragma(db, 'busy_timeout')).toBe(5000)
    expect(pragma(db, 'journal_mode')).toBe('memory')
  })

  it('crée le dossier parent et active WAL pour un fichier', () => {
    const root = mkdtempSync(join(tmpdir(), 'ndi-db-'))
    tempDirs.push(root)
    const file = join(root, 'nested', 'deeper', 'app.db')
    const db = openDatabase(file)
    opened.push(db)
    expect(existsSync(file)).toBe(true)
    expect(pragma(db, 'journal_mode')).toBe('wal')
    expect(pragma(db, 'foreign_keys')).toBe(1)
  })
})

describe('transaction', () => {
  it('valide et renvoie le résultat', () => {
    const db = memoryDb()
    db.exec('CREATE TABLE t (v INTEGER)')
    const result = transaction(db, () => {
      db.exec('INSERT INTO t VALUES (1)')
      return 'ok'
    })
    expect(result).toBe('ok')
    expect(db.prepare('SELECT COUNT(*) AS n FROM t').get()?.n).toBe(1)
  })

  it('annule puis relance l\'erreur', () => {
    const db = memoryDb()
    db.exec('CREATE TABLE t (v INTEGER)')
    expect(() =>
      transaction(db, () => {
        db.exec('INSERT INTO t VALUES (1)')
        throw new Error('boom')
      }),
    ).toThrow('boom')
    expect(db.prepare('SELECT COUNT(*) AS n FROM t').get()?.n).toBe(0)
    expect(db.isTransaction).toBe(false)
  })

  it('relance l\'erreur d\'origine si la transaction a déjà été close', () => {
    const db = memoryDb()
    expect(() =>
      transaction(db, () => {
        db.exec('COMMIT')
        throw new Error('déjà clos')
      }),
    ).toThrow('déjà clos')
  })
})

describe('migrate', () => {
  it('ignores non-numeric ids found in a pre-existing schema_migrations table', () => {
    const db = memoryDb()
    db.exec('CREATE TABLE schema_migrations (id, name TEXT NOT NULL, applied_at TEXT NOT NULL)')
    db.exec("INSERT INTO schema_migrations VALUES ('legacy', 'legacy', 'x'), (1, 'create_a', 'x')")

    expect(migrate(db, [create(1, 'a'), create(2, 'b')])).toEqual([2])
  })

  it('applique dans l\'ordre des id et renvoie les id appliqués', () => {
    const db = memoryDb()
    const applied = migrate(db, [create(2, 'b'), create(1, 'a'), create(3, 'c')])
    expect(applied).toEqual([1, 2, 3])
    const rows = db.prepare('SELECT id, name, applied_at FROM schema_migrations ORDER BY rowid').all()
    expect(rows.map((r) => r.id)).toEqual([1, 2, 3])
    expect(rows.map((r) => r.name)).toEqual(['create_a', 'create_b', 'create_c'])
    for (const row of rows) expect(new Date(String(row.applied_at)).toISOString()).toBe(row.applied_at)
  })

  it('est idempotente et n\'applique que les nouvelles migrations', () => {
    const db = memoryDb()
    const first = [create(1, 'a')]
    expect(migrate(db, first)).toEqual([1])
    expect(migrate(db, first)).toEqual([])
    expect(migrate(db, [...first, create(2, 'b')])).toEqual([2])
    expect(tableNames(db)).toEqual(['a', 'b', 'schema_migrations'])
  })

  it('accepte une liste vide', () => {
    const db = memoryDb()
    expect(migrate(db, [])).toEqual([])
    expect(tableNames(db)).toEqual(['schema_migrations'])
  })

  it('refuse les id dupliqués avant toute écriture', () => {
    const db = memoryDb()
    expect(() => migrate(db, [create(1, 'a'), create(1, 'b')])).toThrow(Error)
    expect(tableNames(db)).toEqual([])
  })

  it('annule uniquement la migration invalide et relance l\'erreur', () => {
    const db = memoryDb()
    const broken: Migration = {
      id: 2,
      name: 'broken',
      sql: 'CREATE TABLE half (id INTEGER); INSERT INTO inexistante VALUES (1)',
    }
    expect(() => migrate(db, [create(1, 'a'), broken, create(3, 'c')])).toThrow(/inexistante/)
    expect(tableNames(db)).toEqual(['a', 'schema_migrations'])
    const ids = db.prepare('SELECT id FROM schema_migrations').all().map((r) => r.id)
    expect(ids).toEqual([1])
    expect(db.isTransaction).toBe(false)
  })

  it('conserve les migrations sur fichier entre deux ouvertures', () => {
    const root = mkdtempSync(join(tmpdir(), 'ndi-db-'))
    tempDirs.push(root)
    const file = join(root, 'data', 'app.db')
    const first = openDatabase(file)
    expect(migrate(first, [create(1, 'a')])).toEqual([1])
    first.close()
    const second = openDatabase(file)
    opened.push(second)
    expect(migrate(second, [create(1, 'a'), create(2, 'b')])).toEqual([2])
  })
})
