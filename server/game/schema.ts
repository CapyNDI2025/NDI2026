import type { Migration } from '../db/database.ts'
import { buildAlert } from '../../src/features/namib-flow/logic.ts'
import type { AlertType } from '../../src/features/namib-flow/types.ts'
import { morningMission } from './day.ts'
import type { RunState } from './types.ts'

/** Plafond de parties en base : au-delà, la moins récemment jouée est évincée. */
export const MAX_RUNS = 200
/** Événements gardés dans une partie enregistrée. */
export const KEPT_EVENTS = 8

/**
 * Une ligne par partie, sans clé étrangère : `lifecycle_accounts` est réécrite en entier à chaque
 * sauvegarde, une suppression en cascade effacerait les parties. Le nettoyage est explicite (`prune`).
 * Id 101 : ne croise jamais les migrations du cycle de vie.
 */
export const GAME_MIGRATIONS: readonly Migration[] = [
  {
    id: 101,
    name: 'expedition_runs',
    sql: `CREATE TABLE expedition_runs (
  account_id TEXT PRIMARY KEY,
  day INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  data TEXT NOT NULL
)`,
  },
]

const PHASES: ReadonlySet<unknown> = new Set(['cards', 'outing', 'day-over', 'mission-over'])
const ROLES: ReadonlySet<unknown> = new Set(['explorer', 'medic', 'logistician', 'scientist'])
/** Champs de la mission toujours enregistrés : le jour du matin, le journal et l'horodatage. */
const ALWAYS_KEPT: ReadonlySet<string> = new Set(['dayNumber', 'events', 'updatedAt'])
/** Préfixe et 8 caractères aléatoires : assez pour distinguer 8 événements, 28 octets de moins chacun. */
const EVENT_ID_LENGTH = 12
const ALERT_KEPT: ReadonlySet<string> = new Set(['id', 'type', 'triggeredAt'])
const ALERT_TYPES: readonly AlertType[] = ['snake', 'storm', 'heatstroke']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/** Champs de premier niveau d'une partie et leur contrôle. */
const FIELD_CHECKS: Readonly<Record<string, (value: unknown) => boolean>> = {
  accountId: (value) => typeof value === 'string',
  seed: isNumber,
  role: (value) => ROLES.has(value),
  day: isNumber,
  totalDays: isNumber,
  phase: (value) => PHASES.has(value),
  outcome: (value) => typeof value === 'string',
  pending: Array.isArray,
  incident: (value) => value === null || isRecord(value),
  condition: isRecord,
  hqUsed: isRecord,
  stats: isRecord,
  mission: (value) => isRecord(value) && Array.isArray(value.events),
}

/** Contrôle du premier niveau d'une partie relue (version 1), et du journal que les écrans parcourent. */
export function isRunState(value: unknown): value is RunState {
  if (!isRecord(value) || value.version !== 1) return false
  return Object.entries(FIELD_CHECKS).every(([key, check]) => check(value[key]))
}

/** Le matin de référence d'une mission : ce que la graine redonne pour ce jour sans rien enregistrer. */
function baseline(seed: number, mission: Record<string, unknown>): Record<string, unknown> {
  return { ...morningMission(seed, isNumber(mission.dayNumber) ? mission.dayNumber : 1, '') }
}

/** Les champs qui diffèrent de la référence, plus ceux toujours gardés. */
function changes(value: object, reference: Record<string, unknown>, kept: ReadonlySet<string>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(value).filter(([key, field]) => kept.has(key) || JSON.stringify(field) !== JSON.stringify(reference[key])),
  )
}

/** Une alerte se résume à son type, son identifiant et son heure : le reste vient de son modèle. */
function alertTemplate(alert: unknown): Record<string, unknown> | null {
  if (!isRecord(alert)) return null
  const type = ALERT_TYPES.find((candidate) => candidate === alert.type)
  return type === undefined ? {} : { ...buildAlert(type, '') }
}

/**
 * Forme enregistrée : la mission ne garde que ce qui diffère du matin de référence (même graine, même
 * jour), l'alerte que ce qui diffère de son modèle, et le journal ses 8 derniers événements, aux
 * identifiants raccourcis. La ligne reste ainsi sous 4 Ko, même sur des missions de 30 jours.
 */
export function packRun(run: RunState): Record<string, unknown> {
  const { mission } = run
  const events = mission.events.slice(0, KEPT_EVENTS).map((event) => ({ ...event, id: event.id.slice(0, EVENT_ID_LENGTH) }))
  const template = alertTemplate(mission.activeAlert)
  const activeAlert = mission.activeAlert && template ? changes(mission.activeAlert, template, ALERT_KEPT) : null
  const packed = { ...mission, events, activeAlert }
  return { ...run, mission: changes(packed, baseline(run.seed, packed), ALWAYS_KEPT) }
}

/** Relit une forme enregistrée : le matin de référence et le modèle d'alerte complètent la mission. `null` si illisible. */
export function unpackRun(data: unknown): RunState | null {
  if (!isRecord(data) || !isNumber(data.seed) || !isRecord(data.mission)) return null
  const mission = { ...baseline(data.seed, data.mission), ...data.mission }
  const template = alertTemplate(mission.activeAlert)
  const activeAlert = template && isRecord(mission.activeAlert) ? { ...template, ...mission.activeAlert } : null
  const run = { ...data, mission: { ...mission, activeAlert } }
  return isRunState(run) ? run : null
}
