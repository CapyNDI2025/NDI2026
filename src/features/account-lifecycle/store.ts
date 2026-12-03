import { STORAGE_KEY } from './config.ts'
import { parseState } from './state-schema.ts'
import type { LifecycleState, LifecycleStore } from './types.ts'

/** Sous-ensemble de `BroadcastChannel` utilisé par le store (injectable dans les tests). */
export interface MessageChannelLike {
  postMessage(message: unknown): void
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void
  close(): void
}

interface BrowserStoreOptions {
  readonly storage: Storage
  readonly channel: MessageChannelLike | null
  readonly fallback: () => LifecycleState
}

const STATE_CHANGED = 'state-changed'
/** Copie de la dernière valeur illisible écartée au profit de `fallback()`. */
export const CORRUPT_KEY = `${STORAGE_KEY}.corrupt`

export function createMemoryStore(initial: LifecycleState): LifecycleStore {
  let state = initial
  const listeners = new Set<(state: LifecycleState) => void>()
  return {
    getState: () => state,
    setState: (next) => {
      state = next
      listeners.forEach((listener) => listener(state))
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

/** Valeur stockée → état, ou motif du refus. */
function decode(raw: string): LifecycleState | string {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return 'JSON invalide'
  }
  return parseState(parsed) ?? 'schéma refusé'
}

/**
 * Met de côté une valeur illisible avant que le premier `setState` ne l'écrase. Une copie déjà présente est
 * gardée : c'est la plus ancienne, prise avant la perte (les suivantes ne sont souvent que des relectures).
 */
function quarantine(storage: Storage, raw: string, reason: string): void {
  console.warn(`[lifecycle] état local illisible (${reason}) : remplacé par l'état de démonstration`)
  if (storage.getItem(CORRUPT_KEY) !== null) return
  try {
    storage.setItem(CORRUPT_KEY, raw)
  } catch (error) {
    console.warn("[lifecycle] copie de l'état illisible impossible", error)
  }
}

function readState(storage: Storage, fallback: () => LifecycleState): LifecycleState {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) {
    return fallback()
  }
  const decoded = decode(raw)
  if (typeof decoded !== 'string') return decoded
  quarantine(storage, raw, decoded)
  return fallback()
}

function isStateChangedMessage(data: unknown): boolean {
  return typeof data === 'object' && data !== null && 'type' in data && data.type === STATE_CHANGED
}

/**
 * Store navigateur : `localStorage` pour la persistance, `BroadcastChannel` pour le temps réel entre onglets.
 * Un état absent, corrompu ou d'une autre version est remplacé par `fallback()` (état de démonstration) ;
 * une valeur illisible est d'abord copiée sous `CORRUPT_KEY` et signalée en console.
 */
export function createBrowserStore({ storage, channel, fallback }: BrowserStoreOptions): LifecycleStore {
  const memory = createMemoryStore(readState(storage, fallback))
  channel?.addEventListener('message', (event) => {
    const data: unknown = event.data
    if (isStateChangedMessage(data)) {
      memory.setState(readState(storage, fallback))
    }
  })
  // Fonction liée : unicorn/require-post-message-target-origin confond
  // `BroadcastChannel#postMessage` (sans `targetOrigin`) avec `window.postMessage`.
  const broadcast = channel === null ? () => undefined : channel.postMessage.bind(channel)
  return {
    getState: memory.getState,
    subscribe: memory.subscribe,
    setState: (next) => {
      storage.setItem(STORAGE_KEY, JSON.stringify(next))
      memory.setState(next)
      // L'état est déjà écrit : un canal fermé ne doit pas faire croire à l'échec de l'action.
      try {
        broadcast({ type: STATE_CHANGED })
      } catch (error) {
        console.warn('[lifecycle] diffusion aux autres onglets impossible', error)
      }
    },
  }
}
