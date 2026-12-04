import { expect } from 'vitest'
import type { GameService } from '../game/service.ts'
import { sendText } from '../http/respond.ts'
import { createTerminal } from '../terminal/handler.ts'
import type { WriteService } from '../terminal/post.ts'
import { startTestServer } from './http-server.ts'
import { expectTerminalText, liveGame, liveService } from './terminal.ts'

/** En-têtes d'un `curl` ordinaire, puis ceux de `curl -d`. */
export const CURL = { 'User-Agent': 'curl/8.5.0', Accept: '*/*' } as const
export const FORM = { ...CURL, 'Content-Type': 'application/x-www-form-urlencoded' } as const

/** Le terminal, son adresse et les services qu'il sert, pour vérifier l'état après une requête. */
interface Station {
  readonly url: string
  readonly game: GameService
}

/** Réponse lue : `raw` garde les séquences ANSI, `text` est l'écran visible, déjà contrôlé (80 colonnes, sans HTML). */
interface Reply {
  readonly status: number
  readonly headers: Headers
  readonly raw: string
  readonly text: string
}

/** Le terminal (sans délai d'animation) devant un faux site qui répond « site » à tout ce qu'il laisse passer. */
export async function startStation(service: WriteService = liveService(), game: GameService = liveGame()): Promise<Station> {
  const terminal = createTerminal({ service, game, frameDelayMs: 0 })
  const server = await startTestServer(async (req, res) => {
    if (!(await terminal(req, res))) sendText(res, 200, 'site')
  })
  return { url: server.url, game }
}

async function replyOf(response: Response): Promise<Reply> {
  const raw = await response.text()
  return { status: response.status, headers: response.headers, raw, text: expectTerminalText(raw) }
}

/** `curl -sL <url>` (ou une autre méthode sans corps). */
export async function curlGet(url: string, method = 'GET'): Promise<Reply> {
  return replyOf(await fetch(url, { method, headers: CURL }))
}

/** `curl -sL -d "<body>" <url>`. */
export async function curlPost(url: string, body: string): Promise<Reply> {
  return replyOf(await fetch(url, { method: 'POST', headers: FORM, body }))
}

/** Le corps de la première commande `-d "…"` proposée à l'écran (sans commande, la requête suivante échouera). */
function firstCommand(text: string): string {
  const start = text.indexOf('-d "') + '-d "'.length
  return text.slice(start, text.indexOf('"', start))
}

/** Joue la première commande proposée jusqu'à `done` ; chaque réponse doit être un 200. Renvoie le dernier écran. */
export async function playUntil(url: string, done: (text: string) => boolean, maxRequests: number): Promise<string> {
  let text = (await curlGet(`${url}?fixe`)).text
  for (let sent = 0; !done(text); sent += 1) {
    expect(sent).toBeLessThan(maxRequests)
    const reply = await curlPost(url, firstCommand(text))
    expect(reply.status).toBe(200)
    text = reply.text
  }
  return text
}

/** Le vrai service de la démo, mais sans aucun membre du QG : personne ne peut décider. */
export function withoutStaff(): WriteService {
  const service = liveService()
  const { state, now } = service.snapshot()
  return { ...service, snapshot: () => ({ now, state: { ...state, staff: [] } }) }
}
