import * as engine from '../../src/features/account-lifecycle/engine.ts'
import { exportFor } from '../../src/features/account-lifecycle/export.ts'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import type { EventHub } from '../http/sse.ts'
import type { LifecycleRepository } from './repository.ts'
import type { LifecycleService, ServiceResult } from './routes.ts'

export interface ServiceDeps {
  readonly repository: LifecycleRepository
  readonly hub: EventHub
  readonly ids: engine.IdSource
  readonly realNow: () => number
}

const OK: ServiceResult = { ok: true }

/** Base vide : données de démo amorcées à l'heure réelle, puis sauvegardées. */
function seed({ repository, ids, realNow }: ServiceDeps): LifecycleState {
  const seeded = engine.resetDemo(ids, realNow())
  repository.save(seeded)
  return seeded
}

/** L'horloge et la remise à zéro de la démo sont réservées aux administrateurs du QG. */
function asAdmin(
  state: LifecycleState,
  userId: string,
  change: (state: LifecycleState) => LifecycleState,
): engine.EngineResult {
  const actor = engine.resolveActor(state, userId)
  if (actor === null) return { ok: false, error: 'unknown_user' }
  if (actor.role !== 'admin') return { ok: false, error: 'forbidden' }
  return { ok: true, state: change(state) }
}

/**
 * Relie le moteur pur, la persistance SQLite et le temps réel. L'état vit en mémoire et
 * n'avance qu'une fois sauvegardé : la mémoire ne diverge jamais de la base.
 * Base au contenu invalide : `CorruptStateError` remonte et le démarrage échoue, sans réamorçage.
 */
export function createLifecycleService(deps: ServiceDeps): LifecycleService & { readonly tick: () => void } {
  const { repository, hub, ids, realNow } = deps
  let state = repository.load() ?? seed(deps)
  const timeOf = (current: LifecycleState): number => engine.currentTime(current, realNow())
  const now = () => timeOf(state)
  const snapshot = () => ({ state, now: now() })

  /** Sauvegarde d'abord (si elle échoue, rien ne change), puis diffusion de l'instantané. */
  function commit(next: LifecycleState): void {
    repository.save(next)
    state = next
    hub.broadcast('snapshot', snapshot())
  }
  /** Mutation réussie : échéances dues à la nouvelle heure de démo, puis commit. */
  function settle(next: LifecycleState): void {
    commit(engine.tick(next, ids, timeOf(next)))
  }
  function apply(result: engine.EngineResult): ServiceResult {
    if (!result.ok) return result
    settle(result.state)
    return OK
  }
  return {
    snapshot,
    submit: (request) => {
      const submitted = engine.submitRequest(state, request, ids, now())
      settle(submitted.state)
      return submitted.accountId
    },
    dispatch: (accountId, event, userId) => apply(engine.dispatch(state, accountId, event, userId, ids, now())),
    completeOnboarding: (accountId, stepId, userId) =>
      apply(engine.completeOnboarding(state, accountId, stepId, userId, now())),
    advanceClock: (userId, ms) => apply(asAdmin(state, userId, (current) => engine.advanceClock(current, ms))),
    resetClock: (userId) => apply(asAdmin(state, userId, engine.resetClock)),
    /** Démo remise à neuf à l'heure réelle : les comptes créés en répétition disparaissent. */
    resetDemo: (userId) => apply(asAdmin(state, userId, () => engine.resetDemo(ids, realNow()))),
    /** Même document que le client local, à l'heure de démo ; rien n'est sauvegardé ni diffusé. */
    exportData: (accountId, userId) => exportFor(state, accountId, userId, now()),
    /** Appelé par un minuteur : une erreur (disque plein, SQLITE_BUSY) est journalisée, le tick suivant retente. */
    tick: () => {
      try {
        const next = engine.tick(state, ids, now())
        if (next !== state) commit(next)
      } catch (error) {
        console.error('[lifecycle] échec du traitement des échéances, nouvel essai au prochain tick', error)
      }
    },
  }
}
