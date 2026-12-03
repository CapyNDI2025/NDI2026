import { detectApiMode } from './api-mode.ts'
import { createHttpClient } from './client.ts'
import type { HttpClientOptions, LifecycleClient } from './client.ts'
import { createLocalClient } from './client-local.ts'
import { CHANNEL_NAME, STORAGE_KEY } from './config.ts'
import { bootstrapState } from './engine.ts'
import type { IdSource } from './engine.ts'
import { seedState } from './seed.ts'
import { createBrowserStore, createMemoryStore } from './store.ts'
import type { MessageChannelLike } from './store.ts'
import type { LifecycleStore } from './types.ts'

/** Accès au navigateur, injectés. `localStorage` et le canal ne sont ouverts qu'en mode local. */
export interface ClientEnvironment extends HttpClientOptions {
  readonly storage: () => Storage
  readonly openChannel: (name: string) => MessageChannelLike
  readonly ids: IdSource
  readonly realNow: () => number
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

/** `localStorage` s'il est lisible, sinon `null` : l'accès comme le premier `getItem` peuvent lever. */
function openStorageOrNull(env: ClientEnvironment): Storage | null {
  try {
    const storage = env.storage()
    storage.getItem(STORAGE_KEY)
    return storage
  } catch (error) {
    console.warn('localStorage inaccessible : démonstration sans persistance.', error)
    return null
  }
}

/**
 * API du serveur si `/api/health` répond sain ; sinon démonstration autonome dans le navigateur,
 * persistée dans `localStorage` et synchronisée entre onglets, partant de l'état de démonstration.
 * Sans `localStorage` la démonstration vit en mémoire ; sans `BroadcastChannel` elle reste propre à l'onglet.
 */
export async function createClient(env: ClientEnvironment): Promise<LifecycleClient> {
  if ((await detectApiMode(env.fetchFn, env.baseUrl)) === 'http') {
    return createHttpClient(env)
  }
  const { ids, realNow } = env
  const fallback = () => bootstrapState(seedState(realNow()), ids, realNow())
  const storage = openStorageOrNull(env)
  const store: LifecycleStore =
    storage === null ? createMemoryStore(fallback()) : createBrowserStore({ storage, channel: openChannelOrNull(env), fallback })
  return createLocalClient({ store, ids, realNow })
}
