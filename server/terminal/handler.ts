import type { IncomingMessage, ServerResponse } from 'node:http'
import { stripVTControlCharacters } from 'node:util'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { sendText } from '../http/respond.ts'
import { loadFrames, playAnimation } from './animation.ts'
import { accountByNumber } from './dossiers.ts'
import { dossierScreen } from './dossier.ts'
import { homeScreen } from './home.ts'
import { messageScreen } from './message.ts'
import { missionScreen } from './mission.ts'
import { siteUrl, wantsTerminal } from './negotiate.ts'
import { handlePost, type Rendered, type WriteService } from './post.ts'
import { qrx16Parts, qrx16Screen } from './qrx16.ts'
import { teamScreen } from './team.ts'

export interface TerminalDeps {
  readonly service: WriteService
  /** Délai entre deux images de l'animation de QrX16 (raccourci dans les tests). */
  readonly frameDelayMs?: number
}

/** Ce qu'un écran reçoit : l'adresse du site, l'état partagé, l'heure de démo et le paramètre de chemin. */
export interface ScreenRequest {
  readonly site: string
  readonly state: LifecycleState
  readonly now: number
  readonly param: string | undefined
}

/** Un écran renvoie son texte, ou `null` si le paramètre ne désigne rien. */
export type Screen = (request: ScreenRequest) => string | null

/** Écran sans paramètre : `/mission/1` ne désigne rien. */
function withoutParam(draw: (request: ScreenRequest) => string): Screen {
  return (request) => (request.param === undefined ? draw(request) : null)
}

const FRAMES = loadFrames()

const isoOf = (now: number): string => new Date(now).toISOString()

/** Le registre de l'expédition : la file du QG que le site montre sur `/acces`. */
const team = withoutParam(({ site, state }) => teamScreen(site, state))

/** Une `Map` plutôt qu'un objet : `/constructor` ou `/__proto__` ne désignent aucun écran. */
const SCREEN_ROUTES: ReadonlyMap<string, Screen> = new Map(Object.entries({
  '': withoutParam(({ site, state, now }) => homeScreen(site, state, isoOf(now))),
  mission: withoutParam(({ site, now }) => missionScreen(site, isoOf(now))),
  qrx16: withoutParam(({ site, state, now }) => qrx16Screen(site, state, isoOf(now), FRAMES)),
  equipe: team,
  acces: team,
  dossier: ({ site, state, param }) => {
    const account = accountByNumber(state, param)
    return account === null ? null : dossierScreen(site, state, account)
  },
} satisfies Record<string, Screen>))

/** `true` si la requête a reçu sa version terminal, `false` pour laisser le site répondre. */
export type TerminalHandler = (req: IncomingMessage, res: ServerResponse) => boolean | Promise<boolean>

/** Équivalent HTTP de la variable `NO_COLOR` : `?nocolor` sur n'importe quel écran. */
const NO_COLOR = /[?&]nocolor(?:[=&]|$)/

function pathOf(req: IncomingMessage): string {
  return String(req.url).replace(/[?#].*$/, '')
}

/** L'API, les sondes et les fichiers (un point dans le dernier segment) restent au site. */
function isTerminalPath(path: string): boolean {
  if (path.startsWith('/api/') || path === '/healthz') return false
  return !path.slice(path.lastIndexOf('/')).includes('.')
}

function segmentsOf(path: string): readonly string[] {
  return path.split('/').filter((segment) => segment !== '')
}

function render(segments: readonly string[], request: Omit<ScreenRequest, 'param'>): Rendered {
  const [name = '', param, ...rest] = segments
  const route = SCREEN_ROUTES.get(name)
  const body = rest.length === 0 ? route?.({ ...request, param }) : undefined
  if (body === undefined || body === null) {
    return { status: 404, body: messageScreen(request.site, 'Écran inconnu', ['Cette fréquence ne répond pas. Essayez plutôt :']) }
  }
  return { status: 200, body }
}

function isRead(method: string | undefined): boolean {
  return method === 'GET' || method === 'HEAD'
}

/** Seul un GET sur `/qrx16` est animé ; HEAD reçoit la version fixe. */
function isAnimation(method: string | undefined, segments: readonly string[]): boolean {
  return method === 'GET' && segments.join('/') === 'qrx16'
}

/**
 * Version terminal de l'application : même serveur, mêmes données, autre client.
 * Renvoie `false` pour laisser le site répondre (navigateur, API, fichiers).
 */
export function createTerminal({ service, frameDelayMs }: TerminalDeps): TerminalHandler {
  const respond: TerminalHandler = async (req, res) => {
    const path = pathOf(req)
    if (!isTerminalPath(path)) return false
    res.setHeader('Vary', 'Accept, User-Agent')
    if (!wantsTerminal(req.headers)) return false
    const site = siteUrl(req.headers)
    const segments = segmentsOf(path)
    const plain = NO_COLOR.test(String(req.url))
    const written = req.method === 'POST' ? handlePost(req, segments, site, service) : null
    if (written === null && !isRead(req.method)) {
      res.setHeader('Allow', 'GET, HEAD')
      sendText(res, 405, 'Méthode non autorisée sur cet écran.\n')
      return true
    }
    if (!plain && isAnimation(req.method, segments)) {
      const { state, now } = service.snapshot()
      await playAnimation(res, qrx16Parts(site, state, isoOf(now), FRAMES), frameDelayMs)
      return true
    }
    const { status, body } = (await written) ?? render(segments, { site, ...service.snapshot() })
    // Un seul point de sortie : sans couleurs, aucune séquence ANSI ne part, POST compris.
    sendText(res, status, plain ? stripVTControlCharacters(body) : body)
    return true
  }
  // Comme le routeur de l'API : une erreur imprévue devient un 500, jamais un rejet non géré qui arrêterait Node.
  return async (req, res) => {
    try {
      return await respond(req, res)
    } catch (error) {
      console.error('[terminal] erreur inattendue', error)
      sendText(res, 500, 'Station momentanément indisponible. Réessayez dans un instant.\n')
      return true
    }
  }
}
