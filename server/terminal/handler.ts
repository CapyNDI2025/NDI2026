import type { IncomingMessage, ServerResponse } from 'node:http'
import { stripVTControlCharacters } from 'node:util'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import type { GameService } from '../game/service.ts'
import { pathOf } from '../http/path.ts'
import { sendText } from '../http/respond.ts'
import { aventurierView } from './aventurier.ts'
import { accountByNumber } from './dossiers.ts'
import { homeView } from './home.ts'
import { journeeView } from './journee.ts'
import { messageView, withCommands, type Rendered } from './message.ts'
import { siteUrl, wantsTerminal } from './negotiate.ts'
import { handlePost, type WriteService } from './post.ts'
import { canPlay } from './progress.ts'
import { qgView } from './qg.ts'
import { playAnimation } from './stream.ts'
import { teamView } from './team.ts'
import { animationParts, stillText, type View } from './view.ts'

export interface TerminalDeps {
  readonly service: WriteService
  readonly game: GameService
  /** Délai entre deux images de la scène animée (raccourci dans les tests). */
  readonly frameDelayMs?: number
}

/** Ce qu'un écran reçoit : l'adresse du site, l'état partagé, l'heure de démo, les parties et le chemin. */
interface ScreenRequest {
  readonly site: string
  readonly state: LifecycleState
  readonly now: number
  readonly game: GameService
  readonly param: string | undefined
  /** Sous-page : `journee` dans `/aventurier/<n>/journee`. */
  readonly sub: string | undefined
}

/** Un écran renvoie sa vue, ou `null` si le paramètre ne désigne rien. */
type Screen = (request: ScreenRequest) => View | null

/** Écran sans paramètre : `/equipe/1` ne désigne rien. */
function withoutParam(draw: (request: ScreenRequest) => View): Screen {
  return (request) => (request.param === undefined ? draw(request) : null)
}

/** Fiche (`/aventurier/<n>`) ou journée (`/aventurier/<n>/journee`) ; un compte actif sans partie voit son jour 1. */
const aventurierScreen: Screen = ({ site, state, now, game, param, sub }) => {
  const account = accountByNumber(state, param)
  if (account === null) return null
  if (sub === undefined) return aventurierView(site, state, account, [], game.find(account.id))
  if (sub !== 'journee') return null
  const run = canPlay(account.status) ? (game.find(account.id) ?? game.preview(account, now)) : null
  return journeeView(site, state, account, run)
}

/** Le registre : les mêmes comptes que `/acces` sur le site. */
const teamScreen = withoutParam(({ site, state, game }) => teamView(site, state, game.all()))
/** La salle du QG Star Command, que le site montre sur `/hq`. */
const hqScreen = withoutParam(({ site, state, game }) => qgView(site, state, game.all()))

/** Une `Map` plutôt qu'un objet : `/constructor` ou `/__proto__` ne désignent aucun écran. */
const SCREEN_ROUTES: ReadonlyMap<string, Screen> = new Map(Object.entries({
  '': withoutParam(({ site, state }) => homeView(site, state)),
  equipe: teamScreen,
  acces: teamScreen,
  qg: hqScreen,
  hq: hqScreen,
  aventurier: aventurierScreen,
} satisfies Record<string, Screen>))

/** `true` si la requête a reçu sa version terminal, `false` pour laisser le site répondre. */
export type TerminalHandler = (req: IncomingMessage, res: ServerResponse) => boolean | Promise<boolean>

/** L'API, les sondes et les fichiers (un point dans le dernier segment) restent au site. */
function isTerminalPath(path: string): boolean {
  if (path.startsWith('/api/') || path === '/healthz') return false
  return !path.slice(path.lastIndexOf('/')).includes('.')
}

function segmentsOf(path: string): readonly string[] {
  return path.split('/').filter((segment) => segment !== '')
}

function render(segments: readonly string[], request: Omit<ScreenRequest, 'param' | 'sub'>): Rendered {
  const [name = '', param, sub, ...rest] = segments
  const route = SCREEN_ROUTES.get(name)
  const view = rest.length === 0 && (sub === undefined || name === 'aventurier') ? route?.({ ...request, param, sub }) : undefined
  if (view === undefined || view === null) {
    const unknown = messageView('Écran inconnu', ['Cette fréquence ne répond pas.', '', 'Essayez plutôt les commandes ci-dessous.'])
    return { status: 404, view: withCommands(unknown, request.site) }
  }
  return { status: 200, view }
}

function isRead(method: string | undefined): boolean {
  return method === 'GET' || method === 'HEAD'
}

/** Paramètres de la requête (`?anime`, `?fixe`, `?nocolor`), fragment exclu. */
function queryOf(url: string | undefined): URLSearchParams {
  const target = String(url).split('#', 1).join('')
  return new URLSearchParams(target.includes('?') ? target.slice(target.indexOf('?') + 1) : '')
}

/** Équivalent HTTP de la variable `NO_COLOR` : `?nocolor` sur n'importe quel écran, POST compris. */
export function wantsNoColor(url: string | undefined): boolean {
  return queryOf(url).has('nocolor')
}

/**
 * L'écran fixe par défaut : c'est la sortie que le jury enregistre. Seul un GET qui demande `?anime`
 * reçoit la scène animée, sauf avec `?fixe` (ancien réglage, gardé) ou `?nocolor`.
 */
export function wantsAnimation(method: string | undefined, url: string | undefined): boolean {
  if (method !== 'GET') return false
  const query = queryOf(url)
  return query.has('anime') && !query.has('fixe') && !query.has('nocolor')
}

/** Sert l'écran terminal demandé, ou renvoie `false` pour laisser le site répondre. */
async function respond(
  { service, game, frameDelayMs }: TerminalDeps,
  req: IncomingMessage,
  res: ServerResponse,
): Promise<boolean> {
  const path = pathOf(String(req.url))
  if (!isTerminalPath(path)) return false
  res.setHeader('Vary', 'Accept, User-Agent')
  if (!wantsTerminal(req.headers)) return false
  const site = siteUrl(req.headers)
  const segments = segmentsOf(path)
  const written = req.method === 'POST' ? handlePost(req, segments, site, { service, game }) : null
  if (written === null && !isRead(req.method)) {
    res.setHeader('Allow', 'GET, HEAD')
    sendText(res, 405, 'Méthode non autorisée sur cet écran.\n')
    return true
  }
  const { status, view } = (await written) ?? render(segments, { site, game, ...service.snapshot() })
  if (status === 200 && wantsAnimation(req.method, req.url)) await playAnimation(res, animationParts(view), frameDelayMs)
  else sendText(res, status, wantsNoColor(req.url) ? stripVTControlCharacters(stillText(view)) : stillText(view))
  return true
}

/**
 * Version terminal de l'application : même serveur, mêmes données, autre client.
 * Renvoie `false` pour laisser le site répondre (navigateur, API, fichiers).
 */
export function createTerminal(deps: TerminalDeps): TerminalHandler {
  // Comme le routeur de l'API : une erreur imprévue devient un 500, jamais un rejet non géré qui arrêterait Node.
  return async (req, res) => {
    try {
      return await respond(deps, req, res)
    } catch (error) {
      console.error('[terminal] erreur inattendue', error)
      sendText(res, 500, 'Station momentanément indisponible. Réessayez dans un instant.\n')
      return true
    }
  }
}
