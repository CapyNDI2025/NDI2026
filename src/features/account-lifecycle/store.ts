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

function readState(storage: Storage, fallback: () => LifecycleState): LifecycleState {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) {
    return fallback()
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return fallback()
  }
  return parseState(parsed) ?? fallback()
}

function isStateChangedMessage(data: unknown): boolean {
  return typeof data === 'object' && data !== null && 'type' in data && data.type === STATE_CHANGED
}

/**
 * Store navigateur : `localStorage` pour la persistance, `BroadcastChannel` pour le temps réel entre onglets.
 * Un état absent, corrompu ou d'une autre version est remplacé par `fallback()` (état de démonstration).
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
      broadcast({ type: STATE_CHANGED })
    },
  }
}
