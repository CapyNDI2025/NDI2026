/**
 * Client de secours du cycle de vie : même contrat que le client HTTP, sans serveur.
 * Les mutations passent par l'engine sur un `LifecycleStore` ; les erreurs portent les mêmes
 * statuts et codes que l'API pour que l'interface affiche les mêmes messages dans les deux modes.
 */
import { ClientError } from './client.ts'
import type { LifecycleClient, LifecycleSnapshot } from './client.ts'
import { DAY_MS } from './config.ts'
import * as engine from './engine.ts'
import type { EngineError, EngineResult, IdSource } from './engine.ts'
import { epochToIsoDate } from './format.ts'
import type { LifecycleState, LifecycleStore } from './types.ts'
import { validateRequest } from './validation.ts'

export interface LocalClientOptions {
  readonly store: LifecycleStore
  readonly ids: IdSource
  /** Heure réelle ; la démo y ajoute le décalage de l'horloge voyageuse. */
  readonly realNow: () => number
}

type LocalError = EngineError | 'invalid_request'

/** Statuts de l'API (`BACKEND_BRIEF.md`, tableau des erreurs). */
const STATUS_BY_ERROR: Readonly<Record<LocalError, number>> = {
  unknown_user: 401,
  forbidden: 403,
  not_found: 404,
  invalid_transition: 409,
  missing_reason: 400,
  closure_too_soon: 400,
  invalid_request: 400,
}

const MAX_ADVANCE_MS = 30 * DAY_MS

const refuse = (error: LocalError): ClientError => new ClientError(STATUS_BY_ERROR[error], error)

export function createLocalClient({ store, ids, realNow }: LocalClientOptions): LifecycleClient {
  const snapshotOf = (state: LifecycleState): LifecycleSnapshot => ({ state, now: engine.currentTime(state, realNow()) })

  /** Enregistre l'état, après les échéances dues à l'heure (éventuellement décalée) de la démo. */
  const commit = (next: LifecycleState): void => {
    store.setState(engine.tick(next, ids, snapshotOf(next).now))
  }

  const apply = (result: EngineResult): void => {
    if (!result.ok) throw refuse(result.error)
    commit(result.state)
  }

  const asAdmin = (userId: string, change: (state: LifecycleState) => LifecycleState): void => {
    const state = store.getState()
    const actor = engine.resolveActor(state, userId)
    if (actor === null) throw refuse('unknown_user')
    if (actor.role !== 'admin') throw refuse('forbidden')
    commit(change(state))
  }

  return {
    load: () => Promise.resolve(snapshotOf(store.getState())),
    subscribe: (listener) => store.subscribe((state) => listener(snapshotOf(state))),
    submitRequest: async (request) => {
      const state = store.getState()
      const { now } = snapshotOf(state)
      if (Object.keys(validateRequest(request, epochToIsoDate(now)).errors).length > 0) {
        throw refuse('invalid_request')
      }
      const submitted = engine.submitRequest(state, request, ids, now)
      commit(submitted.state)
      return submitted.accountId
    },
    dispatch: async (userId, accountId, event) => {
      const state = store.getState()
      apply(engine.dispatch(state, accountId, event, userId, ids, snapshotOf(state).now))
    },
    completeOnboarding: async (userId, accountId, stepId) => {
      const state = store.getState()
      apply(engine.completeOnboarding(state, accountId, stepId, userId, snapshotOf(state).now))
    },
    advanceClock: async (userId, ms) => {
      if (!Number.isFinite(ms) || ms <= 0 || ms > MAX_ADVANCE_MS) throw refuse('invalid_request')
      asAdmin(userId, (state) => engine.advanceClock(state, ms))
    },
    resetClock: async (userId) => {
      asAdmin(userId, engine.resetClock)
    },
  }
}
