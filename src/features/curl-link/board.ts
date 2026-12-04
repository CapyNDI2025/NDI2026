/** Phase de la journée d'un aventurier du terminal (voir `server/game/types.ts`). */
export type BoardPhase = 'cards' | 'outing' | 'day-over' | 'mission-over'

/** Une ligne du classement servi par `GET /api/game/board`. */
export interface BoardRow {
  readonly number: number
  readonly name: string
  readonly day: number
  readonly totalDays: number
  readonly phase: BoardPhase
  readonly score: number
  readonly rank: string
  /** Imprévu en cours, déjà formulé par le serveur, ou `null`. */
  readonly incident: string | null
}

export const BOARD_URL = '/api/game/board'

export const PHASE_LABELS: Readonly<Record<BoardPhase, string>> = {
  cards: 'Au camp, préparatifs du matin',
  outing: 'En sortie dans les dunes',
  'day-over': 'Nuit au camp',
  'mission-over': 'Mission terminée',
}

function isPhase(value: unknown): value is BoardPhase {
  return typeof value === 'string' && Object.hasOwn(PHASE_LABELS, value)
}

function isRow(value: unknown): value is BoardRow {
  if (typeof value !== 'object' || value === null) return false
  const row = value as Record<string, unknown>
  const numbers = [row.number, row.day, row.totalDays, row.score].every((field) => typeof field === 'number')
  const texts = typeof row.name === 'string' && typeof row.rank === 'string'
  return numbers && texts && isPhase(row.phase) && (row.incident === null || typeof row.incident === 'string')
}

/** Classement lu dans la réponse, ou `null` si elle n'a pas la forme attendue. */
export function parseBoard(body: unknown): readonly BoardRow[] | null {
  if (typeof body !== 'object' || body === null || !('adventurers' in body)) return null
  const { adventurers } = body
  return Array.isArray(adventurers) && adventurers.every(isRow) ? adventurers : null
}

/** Classement du serveur ; `null` s'il ne le sert pas (site statique, ancienne version). Rejette si le réseau tombe. */
export async function fetchBoard(fetchFn: typeof fetch, signal: AbortSignal): Promise<readonly BoardRow[] | null> {
  const response = await fetchFn(BOARD_URL, { signal })
  return response.ok ? parseBoard(await response.json()) : null
}
