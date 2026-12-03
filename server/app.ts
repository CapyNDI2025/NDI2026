import type { IncomingMessage, ServerResponse } from 'node:http'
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

function pathOf(req: IncomingMessage): string {
  return String(req.url).replace(/[?#].*$/, '')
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

export function createApp(
  options: AppOptions,
): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  const router = createRouter()
  options.registerRoutes(router)
  const serveStatic = createStaticHandler(options.distDir)

  return async (req, res) => {
    const path = pathOf(req)
    if (handleHealth(req, res, path, options.revision)) return
    if (req.method === 'POST' && options.allowMutation?.(req) === false) {
      if (isApiPath(path)) sendJson(res, 429, { error: 'rate_limited' })
      else sendText(res, 429, 'Trop de transmissions : réessayez dans quelques secondes.\n')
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
}
