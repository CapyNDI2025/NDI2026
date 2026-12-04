/**
 * Client de secours du cycle de vie : même contrat que le client HTTP, sans serveur.
 * Les mutations passent par l'engine sur un `LifecycleStore` ; les erreurs portent les mêmes
 * statuts et codes que l'API pour que l'interface affiche les mêmes messages dans les deux modes.
 */
import { STATUS_BY_ERROR } from './api-errors.ts'
import type { ApiErrorCode } from './api-errors.ts'
import { ClientError } from './client.ts'
import type { LifecycleClient, LifecycleSnapshot } from './client.ts'
import { DAY_MS, TICK_INTERVAL_MS } from './config.ts'
import * as engine from './engine.ts'
import type { EngineResult, IdSource } from './engine.ts'
import { exportFor } from './export.ts'
import { epochToIsoDate } from './format.ts'
import type { LifecycleState, LifecycleStore } from './types.ts'
import { validateRequest } from './validation.ts'

export interface LocalClientOptions {
  readonly store: LifecycleStore
  readonly ids: IdSource
  /** Heure réelle ; la démo y ajoute le décalage de l'horloge voyageuse. */
  readonly realNow: () => number
  /** Programme `run` toutes les `periodMs` ms et renvoie la fonction qui l'arrête ; injectable pour les tests. */
  readonly schedule?: (run: () => void, periodMs: number) => () => void
}

const intervalSchedule = (run: () => void, periodMs: number): (() => void) => {
  const id = setInterval(run, periodMs)
  return () => {
    clearInterval(id)
  }
}

const MAX_ADVANCE_MS = 30 * DAY_MS

const refuse = (error: ApiErrorCode): ClientError => new ClientError(STATUS_BY_ERROR[error], error)

export function createLocalClient({
  store,
  ids,
  realNow,
  schedule = intervalSchedule,
}: LocalClientOptions): LifecycleClient {
  const snapshotOf = (state: LifecycleState): LifecycleSnapshot => ({ state, now: engine.currentTime(state, realNow()) })

  /** Enregistre l'état, après les échéances dues à l'heure (éventuellement décalée) de la démo. */
  const commit = (next: LifecycleState): void => {
    store.setState(engine.tick(next, ids, snapshotOf(next).now))
  }

  /** Traite les échéances dues ; ne touche ni au store ni aux abonnés quand rien n'est dû. */
  const processDue = (): LifecycleState => {
    const state = store.getState()
    const due = engine.tick(state, ids, snapshotOf(state).now)
    if (due !== state) store.setState(due)
    return due
  }

  /** Le tick tourne tant qu'un abonné écoute : démarré au premier, arrêté au dernier. */
  let subscribers = 0
  const stops: (() => void)[] = []
  const retain = (): void => {
    subscribers += 1
    if (subscribers === 1) {
      stops.push(
        schedule(() => {
          processDue()
        }, TICK_INTERVAL_MS),
      )
    }
  }
  const release = (): void => {
    subscribers -= 1
    if (subscribers === 0) stops.splice(0).forEach((stop) => stop())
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
    /** Comme le tick périodique du serveur : une échéance passée (page rouverte plus tard) est traitée au chargement. */
    load: () => {
      return Promise.resolve(snapshotOf(processDue()))
    },
    subscribe: (listener) => {
      const unsubscribe = store.subscribe((state) => listener(snapshotOf(state)))
      retain()
      let active = true
      return () => {
        if (!active) return
        active = false
        unsubscribe()
        release()
      }
    },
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
    /** L'état de démo neuf remplace celui du store, qui l'écrit et l'annonce aux autres onglets. */
    resetDemo: async (userId) => {
      asAdmin(userId, () => engine.resetDemo(ids, realNow()))
    },
    /** Même document et mêmes refus que le serveur : le membre exporte son propre compte, en lecture seule. */
    exportMyData: async (userId) => {
      const state = store.getState()
      const result = exportFor(state, userId, userId, snapshotOf(state).now)
      if (!result.ok) throw refuse(result.error)
      return result.document
    },
  }
}
