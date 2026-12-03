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

/** Colonnes `data` d'une table, dans l'ordre d'écriture (puis d'un tri SQL éventuel). */
function readData(db: DatabaseSync, sql: string): unknown[] {
  return db.prepare(sql).all().map((row) => JSON.parse(String(row.data)) as unknown)
}

function readClockOffset(db: DatabaseSync): number | null {
  const row = db.prepare('SELECT value FROM lifecycle_meta WHERE key = ?').get(CLOCK_KEY)
  return row === undefined ? null : Number(row.value)
}

function loadState(db: DatabaseSync): LifecycleState | null {
  const clockOffsetMs = readClockOffset(db)
  if (clockOffsetMs === null) return null
  return parseState({
    version: 1,
    staff: readData(db, 'SELECT data FROM lifecycle_staff ORDER BY rowid'),
    accounts: readData(db, 'SELECT data FROM lifecycle_accounts ORDER BY rowid'),
    notifications: readData(db, 'SELECT data FROM lifecycle_notifications ORDER BY at, rowid'),
    clockOffsetMs,
  })
}

function writeState(db: DatabaseSync, state: LifecycleState): void {
  db.prepare('DELETE FROM lifecycle_staff').run()
  db.prepare('DELETE FROM lifecycle_accounts').run()
  db.prepare('DELETE FROM lifecycle_notifications').run()
  const insertStaff = db.prepare('INSERT INTO lifecycle_staff (id, data) VALUES (?, ?)')
  for (const member of state.staff) insertStaff.run(member.id, JSON.stringify(member))
  const insertAccount = db.prepare(
    'INSERT INTO lifecycle_accounts (id, status, updated_at, data) VALUES (?, ?, ?, ?)',
  )
  for (const account of state.accounts) {
    insertAccount.run(account.id, account.status, account.updatedAt, JSON.stringify(account))
  }
  const insertNotification = db.prepare(
    'INSERT INTO lifecycle_notifications (id, account_id, at, data) VALUES (?, ?, ?, ?)',
  )
  for (const note of state.notifications) {
    insertNotification.run(note.id, note.accountId, note.at, JSON.stringify(note))
  }
  db.prepare(
    'INSERT INTO lifecycle_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(CLOCK_KEY, String(state.clockOffsetMs))
}

export function createLifecycleRepository(db: DatabaseSync): LifecycleRepository {
  migrate(db, LIFECYCLE_MIGRATIONS)
  return {
    load: () => {
      try {
        return loadState(db)
      } catch (error) {
        if (error instanceof SyntaxError) return null
        throw error
      }
    },
    save: (state) => transaction(db, () => writeState(db, state)),
  }
}
