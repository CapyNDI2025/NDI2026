import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export interface Migration {
  readonly id: number
  readonly name: string
  readonly sql: string
}

const IN_MEMORY = ':memory:'

/** Ouvre la base (crée le dossier parent si besoin), active foreign_keys, busy_timeout 5000, WAL hors ':memory:'. */
export function openDatabase(path: string): DatabaseSync {
  const inMemory = path === IN_MEMORY
  if (!inMemory) mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec('PRAGMA foreign_keys = ON')
  db.exec('PRAGMA busy_timeout = 5000')
  if (!inMemory) db.exec('PRAGMA journal_mode = WAL')
  return db
}

/** BEGIN IMMEDIATE / COMMIT, ROLLBACK puis relance en cas d'erreur. */
export function transaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    // Un COMMIT/ROLLBACK explicite dans `work` a pu clore la transaction.
    if (db.isTransaction) db.exec('ROLLBACK')
    throw error
  }
}

function assertUniqueIds(migrations: readonly Migration[]): void {
  const seen = new Set<number>()
  for (const { id } of migrations) {
    if (seen.has(id)) throw new Error(`Migration id dupliqué : ${id}`)
    seen.add(id)
  }
}

function appliedIds(db: DatabaseSync): ReadonlySet<number> {
  const ids = new Set<number>()
  for (const row of db.prepare('SELECT id FROM schema_migrations').all()) {
    if (typeof row.id === 'number') ids.add(row.id)
  }
  return ids
}

function applyOne(db: DatabaseSync, migration: Migration): void {
  transaction(db, () => {
    db.exec(migration.sql)
    db.prepare('INSERT INTO schema_migrations (id, name, applied_at) VALUES (?, ?, ?)').run(
      migration.id,
      migration.name,
      new Date().toISOString(),
    )
  })
}

/** Applique dans l'ordre des id les migrations absentes de schema_migrations(id, name, applied_at), chacune dans une transaction. Renvoie les id appliqués. Id dupliqués → Error. */
export function migrate(db: DatabaseSync, migrations: readonly Migration[]): readonly number[] {
  assertUniqueIds(migrations)
  db.exec(
    'CREATE TABLE IF NOT EXISTS schema_migrations (id INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)',
  )
  const done = appliedIds(db)
  const pending = migrations.filter((m) => !done.has(m.id)).toSorted((a, b) => a.id - b.id)
  for (const migration of pending) applyOne(db, migration)
  return pending.map((m) => m.id)
}
