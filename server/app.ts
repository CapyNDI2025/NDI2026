import type { IncomingMessage, ServerResponse } from 'node:http'
import { pathOf } from './http/path.ts'
import { createRouter, type Router } from './http/router.ts'
import { sendJson, sendText } from './http/respond.ts'
import { createStaticHandler } from './http/static.ts'
import type { TerminalHandler } from './terminal/handler.ts'

export interface AppOptions {
  readonly distDir: string
  /** Révision déployée, exposée par `/api/health`. */
  readonly revision: string
  /** Version terminal (curl) servie sur les mêmes chemins que le site. Optionnelle. */
  readonly terminal?: TerminalHandler
  readonly registerRoutes: (router: Router) => void
  /** Renvoie false pour refuser une requête de mutation (429). Optionnel. */
  readonly allowMutation?: (req: IncomingMessage) => boolean
}

function isApiPath(path: string): boolean {
  return path.startsWith('/api/')
}

/** Répond aux sondes de santé ; renvoie true si la requête est traitée. */
function handleHealth(
  req: IncomingMessage,
  res: ServerResponse,
  path: string,
  revision: string,
): boolean {
  if (req.method !== 'GET') return false
  if (path === '/healthz') {
    sendText(res, 200, 'ok')
    return true
  }
  if (path === '/api/health') {
    sendJson(res, 200, { status: 'ok', revision })
    return true
  }
  return false
}

/** Refuse une mutation au-delà du débit autorisé : JSON pour l'API, texte pour le terminal. */
function sendRateLimited(res: ServerResponse, path: string): void {
  if (isApiPath(path)) sendJson(res, 429, { error: 'rate_limited' })
  else sendText(res, 429, 'Trop de transmissions : réessayez dans quelques secondes.\n')
}

/** Ce que l'application sert, une fois les routes enregistrées. */
interface Handlers {
  readonly options: AppOptions
  readonly router: Router
  readonly serveStatic: ReturnType<typeof createStaticHandler>
}

/** Santé, limite de débit, terminal, API puis fichiers du site, dans cet ordre. */
async function serve({ options, router, serveStatic }: Handlers, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const path = pathOf(String(req.url))
  if (handleHealth(req, res, path, options.revision)) return
  if (req.method === 'POST' && options.allowMutation?.(req) === false) {
    sendRateLimited(res, path)
    return
  }
  if (await options.terminal?.(req, res)) return
  if (await router.handle(req, res)) return
  if (isApiPath(path)) {
    sendJson(res, 404, { error: 'not_found' })
    return
  }
  if (await serveStatic(req, res)) return
  sendText(res, 404, 'Not found')
}

export function createApp(
  options: AppOptions,
): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  const router = createRouter()
  options.registerRoutes(router)
  const handlers: Handlers = { options, router, serveStatic: createStaticHandler(options.distDir) }
  return (req, res) => serve(handlers, req, res)
}
