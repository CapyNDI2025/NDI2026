import type { DatabaseSync } from 'node:sqlite'
import { parseState } from '../../src/features/account-lifecycle/state-schema.ts'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { type Migration, migrate, transaction } from '../db/database.ts'

export const LIFECYCLE_MIGRATIONS: readonly Migration[] = [
  {
    id: 1,
    name: 'lifecycle_state',
    sql: `
      CREATE TABLE lifecycle_staff (id TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE lifecycle_accounts (
        id TEXT PRIMARY KEY, status TEXT NOT NULL, updated_at INTEGER NOT NULL, data TEXT NOT NULL
      );
      CREATE TABLE lifecycle_notifications (
        id TEXT PRIMARY KEY, account_id TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL
      );
      CREATE TABLE lifecycle_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `,
  },
]

export interface LifecycleRepository {
  /** `null` si la base est vide ou si son contenu est invalide. */
  readonly load: () => LifecycleState | null
  /** Remplace l'état persisté, de façon atomique. */
  readonly save: (state: LifecycleState) => void
}

const CLOCK_KEY = 'clock_offset_ms'

type Column = string | number

/** Une table de données : requêtes écrites en entier (aucune concaténation) et sérialisation d'une ligne. */
interface TableSpec<T> {
  readonly clear: string
  readonly insert: string
  readonly select: string
  readonly columns: (item: T) => readonly Column[]
}

const staffTable: TableSpec<LifecycleState['staff'][number]> = {
  clear: 'DELETE FROM lifecycle_staff',
  insert: 'INSERT INTO lifecycle_staff (id, data) VALUES (?, ?)',
  select: 'SELECT data FROM lifecycle_staff ORDER BY rowid',
  columns: (member) => [member.id],
}

const accountTable: TableSpec<LifecycleState['accounts'][number]> = {
  clear: 'DELETE FROM lifecycle_accounts',
  insert: 'INSERT INTO lifecycle_accounts (id, status, updated_at, data) VALUES (?, ?, ?, ?)',
  select: 'SELECT data FROM lifecycle_accounts ORDER BY rowid',
  columns: (account) => [account.id, account.status, account.updatedAt],
}

const notificationTable: TableSpec<LifecycleState['notifications'][number]> = {
  clear: 'DELETE FROM lifecycle_notifications',
  insert: 'INSERT INTO lifecycle_notifications (id, account_id, at, data) VALUES (?, ?, ?, ?)',
  select: 'SELECT data FROM lifecycle_notifications ORDER BY at, rowid',
  columns: (note) => [note.id, note.accountId, note.at],
}

/** `undefined` si le JSON est corrompu : `parseState` rejette alors l'ensemble. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

function readRows<T>(db: DatabaseSync, table: TableSpec<T>): unknown[] {
  return db
    .prepare(table.select)
    .all()
    .map((row) => parseJson(String(row.data)))
}

function writeRows<T>(db: DatabaseSync, table: TableSpec<T>, items: readonly T[]): void {
  db.prepare(table.clear).run()
  const insert = db.prepare(table.insert)
  for (const item of items) insert.run(...table.columns(item), JSON.stringify(item))
}

function loadState(db: DatabaseSync): LifecycleState | null {
  const row = db.prepare('SELECT value FROM lifecycle_meta WHERE key = ?').get(CLOCK_KEY)
  if (row === undefined) return null
  return parseState({
    version: 1,
    staff: readRows(db, staffTable),
    accounts: readRows(db, accountTable),
    notifications: readRows(db, notificationTable),
    clockOffsetMs: Number(row.value),
  })
}

function saveState(db: DatabaseSync, state: LifecycleState): void {
  writeRows(db, staffTable, state.staff)
  writeRows(db, accountTable, state.accounts)
  writeRows(db, notificationTable, state.notifications)
  db.prepare(
    'INSERT INTO lifecycle_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(CLOCK_KEY, String(state.clockOffsetMs))
}

export function createLifecycleRepository(db: DatabaseSync): LifecycleRepository {
  migrate(db, LIFECYCLE_MIGRATIONS)
  return {
    load: () => loadState(db),
    save: (state) => transaction(db, () => saveState(db, state)),
  }
}
