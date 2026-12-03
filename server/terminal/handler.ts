import type { IncomingMessage, ServerResponse } from 'node:http'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { sendText } from '../http/respond.ts'
import type { LifecycleService } from '../lifecycle/routes.ts'
import { paint } from './ansi.ts'
import { accountByNumber } from './dossiers.ts'
import { dossierScreen } from './dossier.ts'
import { homeScreen } from './home.ts'
import { banner, indent, screen } from './layout.ts'
import { commandsFooter } from './menu.ts'
import { missionScreen } from './mission.ts'
import { siteUrl, wantsTerminal } from './negotiate.ts'
import { teamScreen } from './team.ts'

export interface TerminalDeps {
  readonly service: Pick<LifecycleService, 'snapshot'>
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

/** Une `Map` plutôt qu'un objet : `/constructor` ou `/__proto__` ne désignent aucun écran. */
/** Écran sans paramètre : `/mission/1` ne désigne rien. */
function withoutParam(draw: (request: ScreenRequest) => string): Screen {
  return (request) => (request.param === undefined ? draw(request) : null)
}

const SCREEN_ROUTES: ReadonlyMap<string, Screen> = new Map(Object.entries({
  '': withoutParam(({ site, state }) => homeScreen(site, state)),
  mission: withoutParam(({ site, now }) => missionScreen(site, new Date(now).toISOString())),
  equipe: withoutParam(({ site, state }) => teamScreen(site, state)),
  dossier: ({ site, state, param }) => {
    const account = accountByNumber(state, param)
    return account === null ? null : dossierScreen(site, state, account)
  },
} satisfies Record<string, Screen>))

/** `true` si la requête a reçu sa version terminal, `false` pour laisser le site répondre. */
export type TerminalHandler = (req: IncomingMessage, res: ServerResponse) => boolean | Promise<boolean>

function pathOf(req: IncomingMessage): string {
  return String(req.url).replace(/[?#].*$/, '')
}

/** L'API, les sondes et les fichiers (un point dans le dernier segment) restent au site. */
function isTerminalPath(path: string): boolean {
  if (path.startsWith('/api/') || path === '/healthz') return false
  return !path.slice(path.lastIndexOf('/')).includes('.')
}

function notFoundScreen(site: string): string {
  return screen([
    banner('NAMIB FLOW', 'Écran inconnu'),
    [''],
    indent([paint('Cette fréquence ne répond pas. Essayez plutôt :', 'alert')]),
    commandsFooter(site),
  ])
}

function render(path: string, request: Omit<ScreenRequest, 'param'>): { readonly status: number; readonly body: string } {
  const [name = '', param, ...rest] = path.split('/').filter((segment) => segment !== '')
  const route = SCREEN_ROUTES.get(name)
  const body = rest.length === 0 ? route?.({ ...request, param }) : undefined
  if (body === undefined || body === null) return { status: 404, body: notFoundScreen(request.site) }
  return { status: 200, body }
}

/**
 * Version terminal de l'application : même serveur, mêmes données, autre client.
 * Renvoie `false` pour laisser le site répondre (navigateur, API, fichiers).
 */
export function createTerminal({ service }: TerminalDeps): TerminalHandler {
  return (req, res) => {
    const path = pathOf(req)
    if (!isTerminalPath(path)) return false
    res.setHeader('Vary', 'Accept, User-Agent')
    if (!wantsTerminal(req.headers)) return false
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD')
      sendText(res, 405, 'Méthode non autorisée sur cet écran.\n')
      return true
    }
    const { status, body } = render(path, { site: siteUrl(req.headers), ...service.snapshot() })
    sendText(res, status, body)
    return true
  }
}
