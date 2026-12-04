import { once } from 'node:events'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { LifecycleState } from '../src/features/account-lifecycle/types.ts'
import { createApp } from './app.ts'
import { type EnvironmentVariables, readConfig } from './config.ts'
import { openDatabase } from './db/database.ts'
import { createRunRepository } from './game/repository.ts'
import { activeAccountIds, createGameService, type GameService } from './game/service.ts'
import { clientKey, createRateLimiter } from './http/rate-limit.ts'
import { sendError } from './http/respond.ts'
import { createEventHub } from './http/sse.ts'
import { createLifecycleRepository } from './lifecycle/repository.ts'
import { registerLifecycleRoutes } from './lifecycle/routes.ts'
import { createLifecycleService } from './lifecycle/service.ts'
import { createIdSource } from './runtime.ts'
import { registerBoardRoute } from './terminal/board.ts'
import { createTerminal } from './terminal/handler.ts'

/** Serveur démarré : son adresse effective et son arrêt complet. */
export interface RunningServer {
  readonly url: string
  /** Arrête les échéances, termine les flux temps réel, ferme le serveur HTTP puis la base. */
  readonly close: () => Promise<void>
}

/** Mutations par client : rafale de 30, puis une par seconde. */
const MUTATION_LIMIT = { capacity: 30, refillPerSecond: 1 }

/** Efface les parties des comptes fermés ou absents ; une erreur est journalisée, le tick suivant retente. */
function pruneRuns(game: GameService, state: LifecycleState): void {
  try {
    game.prune(activeAccountIds(state))
  } catch (error) {
    console.error('[game] échec du nettoyage des parties, nouvel essai au prochain tick', error)
  }
}

/** Écoute sur `host:port` (port 0 : port libre choisi par le système) et renvoie l'URL effective. */
async function listen(server: Server, port: number, host: string): Promise<string> {
  server.listen(port, host)
  await once(server, 'listening')
  const address = server.address() as AddressInfo
  return `http://${host}:${address.port}`
}

/** Refuse les nouvelles connexions, coupe celles qui restent et attend la fermeture effective. */
async function shutdown(server: Server): Promise<void> {
  const closed = once(server, 'close')
  server.close()
  server.closeAllConnections()
  await closed
}

/**
 * Assemble et démarre le serveur complet à partir de l'environnement fourni.
 * `process.env` n'est jamais lu ici : c'est le rôle de `index.ts`.
 */
export async function start(env: EnvironmentVariables): Promise<RunningServer> {
  const config = readConfig(env)
  const db = openDatabase(config.databasePath)
  const hub = createEventHub()
  const service = createLifecycleService({
    repository: createLifecycleRepository(db),
    hub,
    ids: createIdSource(),
    realNow: Date.now,
  })
  const game = createGameService(createRunRepository(db))
  pruneRuns(game, service.snapshot().state)
  const limiter = createRateLimiter(MUTATION_LIMIT)
  const app = createApp({
    terminal: createTerminal({ service, game }),
    distDir: config.distDir,
    revision: config.revision,
    registerRoutes: (router) => {
      registerLifecycleRoutes(router, service, hub)
      registerBoardRoute(router, service, game)
    },
    allowMutation: (req) => limiter.allow(clientKey(req, config.trustProxy), Date.now()),
  })
  const server = createServer((req, res) => {
    app(req, res).catch((error: unknown) => sendError(res, error))
  })
  const url = await listen(server, config.port, config.host)
  const timer = setInterval(() => {
    service.tick()
    pruneRuns(game, service.snapshot().state)
  }, config.tickIntervalMs)
  timer.unref()
  return {
    url,
    close: async () => {
      clearInterval(timer)
      hub.close()
      await shutdown(server)
      db.close()
    },
  }
}
