import { detectApiMode } from './api-mode.ts'
import { createHttpClient } from './client.ts'
import type { HttpClientOptions, LifecycleClient } from './client.ts'
import { createLocalClient } from './client-local.ts'
import { CHANNEL_NAME } from './config.ts'
import { bootstrapState } from './engine.ts'
import type { IdSource } from './engine.ts'
import { seedState } from './seed.ts'
import { createBrowserStore } from './store.ts'
import type { MessageChannelLike } from './store.ts'

/** Accès au navigateur, injectés. `localStorage` et le canal ne sont ouverts qu'en mode local. */
export interface ClientEnvironment extends HttpClientOptions {
  readonly storage: () => Storage
  readonly openChannel: (name: string) => MessageChannelLike
  readonly ids: IdSource
  readonly realNow: () => number
}

/**
 * API du serveur si `/api/health` répond sain ; sinon démonstration autonome dans le navigateur,
 * persistée dans `localStorage` et synchronisée entre onglets, partant de l'état de démonstration.
 */
export async function createClient(env: ClientEnvironment): Promise<LifecycleClient> {
  if ((await detectApiMode(env.fetchFn, env.baseUrl)) === 'http') {
    return createHttpClient(env)
  }
  const { ids, realNow } = env
  const store = createBrowserStore({
    storage: env.storage(),
    channel: env.openChannel(CHANNEL_NAME),
    fallback: () => bootstrapState(seedState(realNow()), ids, realNow()),
  })
  return createLocalClient({ store, ids, realNow })
}
