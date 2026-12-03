import type { IncomingMessage, ServerResponse } from 'node:http'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { sendText } from '../http/respond.ts'
import type { LifecycleService } from '../lifecycle/routes.ts'
import { paint } from './ansi.ts'
import { homeScreen } from './home.ts'
import { banner, heading, indent, rule, screen } from './layout.ts'
import { menuLines, SCREENS } from './menu.ts'
import { siteUrl, wantsTerminal } from './negotiate.ts'

export interface TerminalDeps {
  readonly service: Pick<LifecycleService, 'snapshot'>
}

/** Ce qu'un écran reçoit : l'adresse du site, l'état partagé et le paramètre de chemin éventuel. */
export interface ScreenRequest {
  readonly site: string
  readonly state: LifecycleState
  readonly param: string | undefined
}

/** Un écran renvoie son texte, ou `null` si le paramètre ne désigne rien. */
export type Screen = (request: ScreenRequest) => string | null

const SCREEN_ROUTES: Readonly<Record<string, Screen>> = {
  '': ({ site, state }) => homeScreen(site, state),
}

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
    [''],
    [heading('Commandes')],
    indent(menuLines(site, SCREENS)),
    [rule()],
  ])
}

function render(path: string, request: Omit<ScreenRequest, 'param'>): { readonly status: number; readonly body: string } {
  const [name = '', param, ...rest] = path.slice(1).split('/')
  const route = SCREEN_ROUTES[name]
  const body = rest.length === 0 ? route?.({ ...request, param: param || undefined }) : undefined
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
    const { status, body } = render(path, { site: siteUrl(req.headers), state: service.snapshot().state })
    sendText(res, status, body)
    return true
  }
}
