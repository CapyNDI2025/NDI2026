import type { DatabaseSync } from 'node:sqlite'
import { isAccount, isNotification, isStaffMember } from '../../src/features/account-lifecycle/state-schema.ts'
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

/**
 * Contenu persisté présent mais illisible (schéma modifié, ligne corrompue). Jidoka : on arrête la ligne
 * plutôt que d'écraser les comptes par les données de démo.
 */
export class CorruptStateError extends Error {
  constructor(detail: string, options?: ErrorOptions) {
    super(`Base lifecycle invalide (${detail}) : rien n'a été modifié, restaurez ou corrigez la base.`, options)
    this.name = 'CorruptStateError'
  }
}

export interface LifecycleRepository {
  /** `null` si la base est vide ; `CorruptStateError` si son contenu est invalide (la base n'est pas modifiée). */
  readonly load: () => LifecycleState | null
  /** Remplace l'état persisté, de façon atomique. */
  readonly save: (state: LifecycleState) => void
}

const CLOCK_KEY = 'clock_offset_ms'

type Column = string | number

/** Une table de données : requêtes écrites en entier (aucune concaténation) et sérialisation d'une ligne. */
interface TableSpec<T> {
  readonly name: string
  readonly clear: string
  readonly insert: string
  readonly select: string
  readonly isRow: (value: unknown) => value is T
  readonly columns: (item: T) => readonly Column[]
}

const staffTable: TableSpec<LifecycleState['staff'][number]> = {
  name: 'lifecycle_staff',
  clear: 'DELETE FROM lifecycle_staff',
  insert: 'INSERT INTO lifecycle_staff (id, data) VALUES (?, ?)',
  select: 'SELECT id, data FROM lifecycle_staff ORDER BY rowid',
  isRow: isStaffMember,
  columns: (member) => [member.id],
}

const accountTable: TableSpec<LifecycleState['accounts'][number]> = {
  name: 'lifecycle_accounts',
  clear: 'DELETE FROM lifecycle_accounts',
  insert: 'INSERT INTO lifecycle_accounts (id, status, updated_at, data) VALUES (?, ?, ?, ?)',
  select: 'SELECT id, data FROM lifecycle_accounts ORDER BY rowid',
  isRow: isAccount,
  columns: (account) => [account.id, account.status, account.updatedAt],
}

const notificationTable: TableSpec<LifecycleState['notifications'][number]> = {
  name: 'lifecycle_notifications',
  clear: 'DELETE FROM lifecycle_notifications',
  insert: 'INSERT INTO lifecycle_notifications (id, account_id, at, data) VALUES (?, ?, ?, ?)',
  select: 'SELECT id, data FROM lifecycle_notifications ORDER BY at, rowid',
  isRow: isNotification,
  columns: (note) => [note.id, note.accountId, note.at],
}

function parseJson(text: string, where: string): unknown {
  try {
    return JSON.parse(text)
  } catch (error) {
    throw new CorruptStateError(`${where} : JSON illisible`, { cause: error })
  }
}

/** Lignes validées une à une : la première ligne fautive est nommée (table et identifiant). */
function readRows<T>(db: DatabaseSync, table: TableSpec<T>): T[] {
  return db
    .prepare(table.select)
    .all()
    .map((row) => {
      const where = `table ${table.name}, ligne « ${String(row.id)} »`
      const value = parseJson(String(row.data), where)
      if (!table.isRow(value)) throw new CorruptStateError(`${where} : contenu non conforme`)
      return value
    })
}

function writeRows<T>(db: DatabaseSync, table: TableSpec<T>, items: readonly T[]): void {
  db.prepare(table.clear).run()
  const insert = db.prepare(table.insert)
  for (const item of items) insert.run(...table.columns(item), JSON.stringify(item))
}

/** Base vide : aucune ligne nulle part. Une horloge absente alors que des données existent est une corruption. */
function loadState(db: DatabaseSync): LifecycleState | null {
  const staff = readRows(db, staffTable)
  const accounts = readRows(db, accountTable)
  const notifications = readRows(db, notificationTable)
  const clock = db.prepare('SELECT value FROM lifecycle_meta WHERE key = ?').get(CLOCK_KEY)
  const where = `table lifecycle_meta, clé « ${CLOCK_KEY} »`
  if (clock === undefined) {
    if (staff.length + accounts.length + notifications.length === 0) return null
    throw new CorruptStateError(`${where} : absente alors que des données existent`)
  }
  const clockOffsetMs = Number(clock.value)
  if (!Number.isFinite(clockOffsetMs)) throw new CorruptStateError(`${where} : nombre attendu`)
  return { version: 1, staff, accounts, notifications, clockOffsetMs }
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
