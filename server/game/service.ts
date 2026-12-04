import { DAY_MS } from '../../src/features/account-lifecycle/config.ts'
import type { Account, LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { newRun } from './day.ts'
import { applyHqAction, type HqAction } from './hq.ts'
import { applyGameAction } from './play.ts'
import type { RunRepository } from './repository.ts'
import { MAX_RUNS } from './schema.ts'
import type { GameAction, GameResult, RunState } from './types.ts'

/** Parties des aventuriers : en mémoire, chargées depuis la base, toujours sauvegardées avant d'être mises à jour. */
export interface GameService {
  readonly find: (accountId: string) => RunState | null
  /** Partie du jour 1 telle qu'elle serait créée, sans rien enregistrer (lecture d'un compte qui n'a pas joué). */
  readonly preview: (account: Account, now: number) => RunState
  readonly play: (account: Account, action: GameAction, now: number) => GameResult
  /** Intervention du QG ; `null` si l'aventurier n'a pas de partie. */
  readonly hq: (accountId: string, action: HqAction, now: number) => GameResult | null
  readonly all: () => readonly RunState[]
  /** Efface les parties des comptes qui ne sont plus actifs (fermés ou absents). */
  readonly prune: (activeIds: ReadonlySet<string>) => void
}

/** Comptes qui peuvent jouer : actifs, ou actifs avec une fermeture programmée. */
export function activeAccountIds(state: LifecycleState): ReadonlySet<string> {
  const playing = state.accounts.filter((account) => account.status === 'active' || account.status === 'closure_scheduled')
  return new Set(playing.map((account) => account.id))
}

/** Durée de la mission demandée, en jours de jeu (au moins 1). */
function missionDays({ missionStart, missionEnd }: Account['request']): number {
  return Math.max(1, Math.round((Date.parse(missionEnd) - Date.parse(missionStart)) / DAY_MS))
}

function iso(now: number): string {
  return new Date(now).toISOString()
}

/** Partie neuve au jour 1, sur la durée et le rôle de la demande. */
function preview(account: Account, now: number): RunState {
  return newRun({ accountId: account.id, role: account.request.expeditionRole, totalDays: missionDays(account.request) }, iso(now))
}

export function createGameService(repository: RunRepository): GameService {
  const load = (): Map<string, RunState> => new Map(repository.all().map((run) => [run.accountId, run]))
  let runs = load()

  /** Sauvegarde d'abord : si elle échoue, la mémoire ne change pas. Une création au plafond relit la base (éviction). */
  function commit(run: RunState, now: number): void {
    const isNew = !runs.has(run.accountId)
    repository.save(run, now)
    if (isNew && runs.size >= MAX_RUNS) runs = load()
    else runs.set(run.accountId, run)
  }

  return {
    find: (accountId) => runs.get(accountId) ?? null,
    preview,
    play: (account, action, now) => {
      const current = runs.get(account.id)
      const run = current ?? preview(account, now)
      const result = applyGameAction(run, action, iso(now))
      // Un refus peut changer la partie (erreur comptée pendant un imprévu) : on enregistre dès qu'elle change.
      if (result.run !== current) commit(result.run, now)
      return result
    },
    hq: (accountId, action, now) => {
      const current = runs.get(accountId)
      if (current === undefined) return null
      const result = applyHqAction(current, action, iso(now))
      if (result.run !== current) commit(result.run, now)
      return result
    },
    all: () => [...runs.values()],
    prune: (activeIds) => {
      for (const accountId of [...runs.keys()].filter((id) => !activeIds.has(id))) {
        repository.remove(accountId)
        runs.delete(accountId)
      }
    },
  }
}
