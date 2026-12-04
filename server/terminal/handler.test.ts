// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { sendText } from '../http/respond.ts'
import { startTestServer } from '../testing/http-server.ts'
import { expectTerminalText, liveGame, liveService } from '../testing/terminal.ts'
import { createTerminal, type TerminalDeps } from './handler.ts'

const CURL = { 'User-Agent': 'curl/8.5.0', Accept: '*/*' }

/** Le terminal devant un faux site qui répond « site » à tout ce qu'il laisse passer. */
async function start(service: TerminalDeps['service'] = liveService()): Promise<string> {
  const terminal = createTerminal({ service, game: liveGame(), frameDelayMs: 1 })
  const server = await startTestServer(async (req, res) => {
    if (!(await terminal(req, res))) sendText(res, 200, 'site')
  })
  return server.url
}

describe('createTerminal', () => {
  it('serves the home screen as UTF-8 plain text to curl', async () => {
    const response = await fetch(await start(), { headers: CURL })

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8')
    expect(response.headers.get('vary')).toBe('Accept, User-Agent')
    expect(expectTerminalText(await response.text())).toContain('NAMIB FLOW')
  })

  it('leaves browsers, the API, health probes and files to the site', async () => {
    const url = await start()
    const browser = await fetch(url, { headers: { Accept: 'text/html' } })

    expect(await browser.text()).toBe('site')
    expect(browser.headers.get('vary')).toBe('Accept, User-Agent')
    for (const path of ['/api/lifecycle/state', '/healthz', '/assets/app.js']) {
      expect(await (await fetch(url + path, { headers: CURL })).text()).toBe('site')
    }
  })

  it('answers unknown screens with a terminal 404 that lists the commands', async () => {
    const url = await start()

    for (const path of ['/inconnu', '/a/b/c']) {
      const response = await fetch(url + path, { headers: CURL })
      expect(response.status).toBe(404)
      expect(expectTerminalText(await response.text())).toContain('Cette fréquence ne répond pas')
    }
  })

  it.each([
    ['/equipe', "MEMBRES DE L'EXPÉDITION"],
    ['/aventurier/1?fixe', 'LÉA MARTIN'],
    ['/aventurier/2', 'Aventurier n°2'],
    ['/aventurier/2/', 'Aventurier n°2'],
  ])('serves %s from the shared data', async (path, title) => {
    const response = await fetch(`${await start()}${path}`, { headers: CURL })

    expect(response.status).toBe(200)
    expect(expectTerminalText(await response.text())).toContain(title)
  })

  it('animates the scene on GET, and serves the still screen with ?fixe or to HEAD', async () => {
    const url = await start()
    const animated = await fetch(url, { headers: CURL })
    const text = await animated.text()
    const still = await fetch(`${url}/?fixe`, { headers: CURL })

    expect(animated.headers.get('x-accel-buffering')).toBe('no')
    expect(text.split('\u001b[12A')).toHaveLength(12)
    expect(expectTerminalText(text)).toContain('COMMANDES')
    expect(still.status).toBe(200)
    expect(await still.text()).not.toContain('\u001b[12A')
    expect((await fetch(`${url}/equipe`, { method: 'HEAD', headers: CURL })).status).toBe(200)
  })

  it.each(['/mission', '/qrx16', '/dossier/1', '/postuler', '/aventurier', '/aventurier/99', '/aventurier/abc', '/constructor', '/__proto__', '/equipe/1'])(
    'answers %s with the terminal 404',
    async (path) => {
      const response = await fetch(`${await start()}${path}`, { headers: CURL })

      expect(response.status).toBe(404)
    },
  )

  it('ignores the query string and the fragment', async () => {
    const response = await fetch(`${await start()}/?couleur=1#ancre`, { headers: CURL })

    expect(response.status).toBe(200)
  })

  it('turns an unexpected failure into a plain-text 500 instead of crashing', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const broken = { ...liveService(), snapshot: () => { throw new Error('base indisponible') } }

    const response = await fetch(await start(broken), { headers: CURL })

    expect(response.status).toBe(500)
    expect(await response.text()).toContain('Station momentanément indisponible')
    expect(error).toHaveBeenCalledWith('[terminal] erreur inattendue', expect.any(Error))
  })

  it('refuses writes on read-only screens', async () => {
    const response = await fetch(await start(), { method: 'DELETE', headers: CURL })

    expect(response.status).toBe(405)
    expect(response.headers.get('allow')).toBe('GET, HEAD')
  })
})

describe('terminal actions', () => {
  const FORM = { ...CURL, 'Content-Type': 'application/x-www-form-urlencoded' }

  async function post(url: string, body: string): Promise<{ readonly status: number; readonly text: string }> {
    const response = await fetch(url, { method: 'POST', headers: FORM, body })
    return { status: response.status, text: expectTerminalText(await response.text()) }
  }

  it('walks a dossier through the HQ decisions', async () => {
    const url = await start()

    const reviewed = await post(`${url}/aventurier/3`, 'action=examiner')
    expect(reviewed.status).toBe(200)
    expect(reviewed.text).not.toContain('\u001b[12A')
    expect(reviewed.text).toContain(`Le site l’affiche déjà en direct : ${url}/acces`)
    expect(reviewed.text).toContain('✓ Décision « examiner » enregistrée par Camille Durand (QG).')
    expect(reviewed.text).toContain("● En cours d'examen")

    const approved = await post(`${url}/aventurier/3`, 'action=valider')
    expect(approved.text).toContain('● Compte actif')
    expect(approved.text).not.toContain('DÉCISIONS DU QG')
  })

  it.each([
    ['/aventurier/3', 'action=reprendre', 409, 'statut actuel du dossier'],
    ['/aventurier/3', 'action=refuser', 400, 'Un motif est obligatoire'],
    ['/aventurier/3', 'action=effacer', 400, 'Action inconnue.'],
    ['/aventurier/99', 'action=valider', 404, 'Dossier introuvable.'],
  ])('refuses POST %s %s with %i', async (path, body, status, message) => {
    const refused = await post(`${await start()}${path}`, body)

    expect(refused.status).toBe(status)
    expect(refused.text).toContain('Transmission refusée')
    expect(refused.text).toContain(message)
  })

  it('does not hide a storage failure behind a refusal', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const broken = { ...liveService(), dispatch: () => { throw new Error('disque plein') } }

    const response = await fetch(`${await start(broken)}/aventurier/3`, { method: 'POST', headers: FORM, body: 'action=examiner' })

    expect(response.status).toBe(500)
  })

  it('refuses a non-form body and writes on read-only screens', async () => {
    const url = await start()
    const json = await fetch(`${url}/aventurier/3`, { method: 'POST', headers: CURL, body: '{}' })

    expect(json.status).toBe(415)
    for (const path of ['/equipe', '/postuler', '/aventurier/3/x', '/']) {
      expect((await fetch(url + path, { method: 'POST', headers: FORM, body: 'nom=Ada' })).status).toBe(405)
    }
  })
})
