import type { DatabaseSync } from 'node:sqlite'
import { migrate, transaction } from '../db/database.ts'
import { GAME_MIGRATIONS, MAX_RUNS, packRun, unpackRun } from './schema.ts'
import type { RunState } from './types.ts'

/** Persistance des parties : une ligne JSON compacte par aventurier. */
export interface RunRepository {
  /** Les parties lisibles, de la moins à la plus récemment jouée. */
  readonly all: () => readonly RunState[]
  readonly save: (run: RunState, at: number) => void
  readonly remove: (accountId: string) => void
}

function parse(data: unknown): unknown {
  try {
    return JSON.parse(String(data))
  } catch {
    return null
  }
}

export function createRunRepository(db: DatabaseSync): RunRepository {
  migrate(db, GAME_MIGRATIONS)
  const exists = db.prepare('SELECT 1 FROM expedition_runs WHERE account_id = ?')
  const upsert = db.prepare(
    `INSERT INTO expedition_runs (account_id, day, updated_at, data) VALUES (?, ?, ?, ?)
     ON CONFLICT(account_id) DO UPDATE SET day = excluded.day, updated_at = excluded.updated_at, data = excluded.data`,
  )
  const count = db.prepare('SELECT COUNT(*) AS total FROM expedition_runs')
  const evictOldest = db.prepare(
    'DELETE FROM expedition_runs WHERE account_id = (SELECT account_id FROM expedition_runs WHERE account_id <> ? ORDER BY updated_at ASC LIMIT 1)',
  )
  const remove = db.prepare('DELETE FROM expedition_runs WHERE account_id = ?')
  const rows = db.prepare('SELECT account_id, data FROM expedition_runs ORDER BY updated_at ASC')

  return {
    all: () =>
      rows.all().flatMap((row) => {
        const run = unpackRun(parse(row.data))
        if (run !== null && run.accountId === row.account_id) return [run]
        // Une partie n'est pas une donnée critique (contrairement aux comptes) : une ligne illisible,
        // après un changement de schéma par exemple, est journalisée puis effacée, et la partie repart au jour 1.
        console.warn('[game] partie illisible recréée', row.account_id)
        remove.run(String(row.account_id))
        return []
      }),
    save: (run, at) => {
      transaction(db, () => {
        const isNew = exists.get(run.accountId) === undefined
        upsert.run(run.accountId, run.day, at, JSON.stringify(packRun(run)))
        if (isNew && Number(count.get()?.total) > MAX_RUNS) evictOldest.run(run.accountId)
      })
    },
    remove: (accountId) => {
      remove.run(accountId)
    },
  }
}
