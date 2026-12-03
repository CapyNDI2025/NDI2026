import { detectApiMode } from './api-mode.ts'
import { createHttpClient } from './client.ts'
import type { HttpClientOptions, LifecycleClient } from './client.ts'
import { createLocalClient } from './client-local.ts'
import type { LocalClientOptions } from './client-local.ts'
import { CHANNEL_NAME, STORAGE_KEY } from './config.ts'
import { bootstrapState } from './engine.ts'
import { randomId } from './ids.ts'
import { seedState } from './seed.ts'
import { createBrowserStore, createMemoryStore } from './store.ts'
import type { MessageChannelLike } from './store.ts'
import type { LifecycleStore } from './types.ts'

const PROBE_KEY = `${STORAGE_KEY}:probe`

/** Accès au navigateur, injectés. `localStorage` et le canal ne sont ouverts qu'en mode local. */
export interface ClientEnvironment extends HttpClientOptions, Omit<LocalClientOptions, 'store'> {
  readonly storage: () => Storage
  readonly openChannel: (name: string) => MessageChannelLike
}

/** Canal inter-onglets, ou `null` (pas de synchronisation) s'il est absent ou refusé par le navigateur. */
function openChannelOrNull(env: ClientEnvironment): MessageChannelLike | null {
  try {
    return env.openChannel(CHANNEL_NAME)
  } catch (error) {
    console.warn('BroadcastChannel indisponible : pas de synchronisation entre onglets.', error)
    return null
  }
}

/** `localStorage` s'il se lit et s'écrit (accès, `getItem` et `setItem` peuvent lever : blocage, quota), sinon `null`. */
function openStorageOrNull(env: ClientEnvironment): Storage | null {
  try {
    const storage = env.storage()
    storage.getItem(STORAGE_KEY)
    storage.setItem(PROBE_KEY, '1')
    storage.removeItem(PROBE_KEY)
    return storage
  } catch (error) {
    console.warn('localStorage inaccessible : démonstration sans persistance.', error)
    return null
  }
}

/**
 * API du serveur si `/api/health` répond sain ; sinon démonstration autonome dans le navigateur,
 * persistée dans `localStorage` et synchronisée entre onglets, partant de l'état de démonstration.
 * Sans `localStorage` ou sans `BroadcastChannel`, la démonstration vit en mémoire, propre à l'onglet :
 * rien n'est écrit dans `localStorage`, pour que deux onglets non synchronisés ne s'écrasent pas.
 */
export async function createClient(env: ClientEnvironment): Promise<LifecycleClient> {
  if ((await detectApiMode(env.fetchFn, env.baseUrl)) === 'http') {
    return createHttpClient(env)
  }
  const { ids, realNow } = env
  const fallback = () => bootstrapState(seedState(realNow()), ids, realNow())
  const storage = openStorageOrNull(env)
  const channel = storage === null ? null : openChannelOrNull(env)
  const store: LifecycleStore =
    storage === null || channel === null ? createMemoryStore(fallback()) : createBrowserStore({ storage, channel, fallback })
  return createLocalClient({ store, ids, realNow })
}

/** Client du navigateur courant : API servie avec la page si elle répond, sinon démonstration locale. */
export function connectBrowserClient(): Promise<LifecycleClient> {
  return createClient({
    baseUrl: window.location.origin,
    fetchFn: globalThis.fetch.bind(globalThis),
    openEventSource: (url) => new EventSource(url),
    storage: () => window.localStorage,
    openChannel: (name) => new BroadcastChannel(name),
    ids: { next: randomId },
    realNow: Date.now,
  })
}
