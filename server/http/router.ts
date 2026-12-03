import type { IncomingMessage, ServerResponse } from 'node:http'
import { HttpError, sendError, sendText } from './respond.ts'

export type RouteParams = Readonly<Record<string, string>>
export type RouteHandler = (
  req: IncomingMessage,
  res: ServerResponse,
  params: RouteParams,
) => void | Promise<void>

export interface Router {
  readonly get: (pattern: string, handler: RouteHandler) => Router
  readonly post: (pattern: string, handler: RouteHandler) => Router
  /** Répond et renvoie true si une route correspond ; 405 (+ en-tête Allow) si le chemin existe pour une autre méthode ; false sinon. Les erreurs levées par un handler passent par sendError. */
  readonly handle: (req: IncomingMessage, res: ServerResponse) => Promise<boolean>
}

interface Route {
  readonly method: string
  readonly segments: readonly string[]
  readonly handler: RouteHandler
}

/** Découpe un chemin en segments non vides (la query string et le fragment sont ignorés). */
function splitPath(url: string): string[] {
  const path = url.split(/[?#]/, 1)[0] ?? ''
  return path.split('/').filter((segment) => segment !== '')
}

function matches(route: Route, segments: readonly string[]): boolean {
  return (
    route.segments.length === segments.length &&
    route.segments.every((part, i) => part.startsWith(':') || part === segments[i])
  )
}

/** Extrait et décode les paramètres ; un segment mal encodé donne une 400. */
function extractParams(route: Route, segments: readonly string[]): RouteParams {
  const params: Record<string, string> = {}
  route.segments.forEach((part, i) => {
    if (!part.startsWith(':')) return
    try {
      params[part.slice(1)] = decodeURIComponent(segments[i] ?? '')
    } catch {
      throw new HttpError(400, 'Paramètre de chemin mal encodé')
    }
  })
  return params
}

function allowedMethods(routes: readonly Route[]): string {
  const methods = new Set(routes.map((route) => route.method))
  if (methods.has('GET')) methods.add('HEAD')
  return [...methods].join(', ')
}

export function createRouter(): Router {
  const routes: Route[] = []

  const router: Router = {
    get: (pattern, handler) => add('GET', pattern, handler),
    post: (pattern, handler) => add('POST', pattern, handler),
    handle,
  }

  function add(method: string, pattern: string, handler: RouteHandler): Router {
    routes.push({ method, segments: splitPath(pattern), handler })
    return router
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const segments = splitPath(req.url ?? '/')
    const candidates = routes.filter((route) => matches(route, segments))
    if (candidates.length === 0) return false
    const method = req.method === 'HEAD' ? 'GET' : (req.method ?? 'GET')
    const route = candidates.find((candidate) => candidate.method === method)
    if (!route) {
      res.setHeader('Allow', allowedMethods(candidates))
      sendText(res, 405, 'Méthode non autorisée')
      return true
    }
    try {
      await route.handler(req, res, extractParams(route, segments))
    } catch (error) {
      sendError(res, error)
    }
    return true
  }

  return router
}
