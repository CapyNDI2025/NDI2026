import type { DatabaseSync } from 'node:sqlite'
import { onTestFinished } from 'vitest'
import { DAY_MS } from '../../src/features/account-lifecycle/config.ts'
import type { Account, ExpeditionRole } from '../../src/features/account-lifecycle/types.ts'
import { makeAccount, makeRequest } from '../../src/test/lifecycle-fixtures.ts'
import { openDatabase } from '../db/database.ts'
import { morningMission, newRun } from '../game/day.ts'
import { createRunRepository, type RunRepository } from '../game/repository.ts'
import { KEPT_EVENTS, packRun } from '../game/schema.ts'
import type { RunState } from '../game/types.ts'

/** Instant des parties de test (les sauvegardes sont datées par l'appelant). */
export const RUN_NOW = Date.UTC(2026, 11, 4, 8)
export const RUN_ISO = new Date(RUN_NOW).toISOString()

/** Partie neuve au jour 1 d'un compte, sur 7 jours par défaut. */
export function runFor(accountId: string, role: ExpeditionRole = 'explorer', totalDays = 7): RunState {
  return newRun({ accountId, role, totalDays }, RUN_ISO)
}

/** Compte actif dont la mission dure `days` jours de jeu. */
export function playerAccount(id: string, days = 7, role: ExpeditionRole = 'scientist'): Account {
  const start = Date.UTC(2026, 11, 10)
  const request = makeRequest({
    expeditionRole: role,
    missionStart: new Date(start).toISOString().slice(0, 10),
    missionEnd: new Date(start + days * DAY_MS).toISOString().slice(0, 10),
  })
  return makeAccount({ id, status: 'active', request })
}

/** Dépôt de parties sur une base en mémoire, ainsi que cette base (pour lire les lignes brutes). */
export function memoryRuns(): { readonly db: DatabaseSync; readonly repository: RunRepository } {
  const db = openDatabase(':memory:')
  onTestFinished(() => db.close())
  return { db, repository: createRunRepository(db) }
}

/** Nombre de lignes de la table des parties. */
export function storedRunCount(db: DatabaseSync): number {
  return Number(db.prepare('SELECT COUNT(*) AS n FROM expedition_runs').get()?.n)
}

/** Partie au dernier jour d'une mission de 30 jours, journal plein : le pire cas de taille de ligne. */
export function lateRun(accountId: string, eventCount = 12): RunState {
  const first = runFor(accountId, 'logistician', 30)
  const mission = morningMission(first.seed, 30, RUN_ISO)
  const events = Array.from({ length: eventCount }, (_, index) => ({
    timestamp: RUN_ISO,
    source: 'system' as const,
    severity: 'info' as const,
    id: `jour-${String(index).padStart(8, '0')}`,
    message: `Jour 30/30 : événement ${index}`,
  }))
  return { ...first, day: 30, mission: { ...mission, events } }
}

/** Ce que la base rend : la forme compacte, passée par JSON comme dans la colonne `data`. */
export function stored(run: RunState): unknown {
  return JSON.parse(JSON.stringify(packRun(run)))
}

/** La partie telle qu'on l'attend après relecture : journal tronqué à 8 événements, identifiants raccourcis à 12 caractères. */
export function truncated(run: RunState): RunState {
  const events = run.mission.events.slice(0, KEPT_EVENTS).map((event) => ({ ...event, id: event.id.slice(0, 12) }))
  return JSON.parse(JSON.stringify({ ...run, mission: { ...run.mission, events } }))
}
