import type { ExpeditionRole, LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { rank, score } from '../game/score.ts'
import type { GameService } from '../game/service.ts'
import type { RunState } from '../game/types.ts'
import { sendJson } from '../http/respond.ts'
import type { Router } from '../http/router.ts'
import type { LifecycleService } from '../lifecycle/routes.ts'
import { leaders, runEntries } from './entries.ts'
import { incidentSummary } from './progress.ts'

/** Une ligne du classement des aventuriers du terminal, telle que le site l'affiche. */
export interface BoardRow {
  readonly number: number
  readonly name: string
  readonly role: ExpeditionRole
  readonly day: number
  readonly totalDays: number
  readonly phase: RunState['phase']
  readonly score: number
  readonly rank: string
  /** Imprévu en cours (« Tempête de sable · erreurs 1/2 »), ou `null`. */
  readonly incident: string | null
}

/** Classement des parties jouées en curl : la même salle du QG que `/qg`, en JSON pour le site. */
export function boardRows(state: LifecycleState, runs: readonly RunState[]): readonly BoardRow[] {
  return leaders(runEntries(state, runs)).map(({ number, account, run }) => {
    const points = score(run.stats)
    return {
      number,
      name: account.request.fullName,
      role: run.role,
      day: run.day,
      totalDays: run.totalDays,
      phase: run.phase,
      score: points,
      rank: rank(points),
      incident: run.incident === null ? null : incidentSummary(run.incident),
    }
  })
}

/** `GET /api/game/board` : lecture seule, sans identité, comme l'écran `/qg` du terminal. */
export function registerBoardRoute(
  router: Router,
  service: Pick<LifecycleService, 'snapshot'>,
  game: Pick<GameService, 'all'>,
): void {
  router.get('/api/game/board', (_req, res) => {
    sendJson(res, 200, { adventurers: boardRows(service.snapshot().state, game.all()) })
  })
}
