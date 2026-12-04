// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { sendText } from '../http/respond.ts'
import { startTestServer } from '../testing/http-server.ts'
import { expectTerminalText, liveService } from '../testing/terminal.ts'
import { createTerminal, type TerminalDeps } from './handler.ts'

const CURL = { 'User-Agent': 'curl/8.5.0', Accept: '*/*' }

/** Le terminal devant un faux site qui répond « site » à tout ce qu'il laisse passer. */
async function start(service: TerminalDeps['service'] = liveService()): Promise<string> {
  const terminal = createTerminal({ service, frameDelayMs: 1 })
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
    expect(expectTerminalText(await response.text())).toContain('NAMIBPULSE')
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
    ['/mission', 'Cockpit de Léa'],
    ['/equipe', "MEMBRES DE L'EXPÉDITION"],
    ['/acces', "MEMBRES DE L'EXPÉDITION"],
    ['/dossier/2', 'Dossier n°2'],
    ['/dossier/2/', 'Dossier n°2'],
  ])('serves %s from the shared data', async (path, title) => {
    const response = await fetch(`${await start()}${path}`, { headers: CURL })

    expect(response.status).toBe(200)
    expect(expectTerminalText(await response.text())).toContain(title)
  })

  it('animates QrX16 on GET and serves the still version to HEAD', async () => {
    const url = await start()
    const animated = await fetch(`${url}/qrx16`, { headers: CURL })
    const text = await animated.text()

    expect(animated.headers.get('x-accel-buffering')).toBe('no')
    expect(text.split('\u001b[20A')).toHaveLength(30)
    expect(expectTerminalText(text)).toContain('Je suis QrX16')
    expect((await fetch(`${url}/qrx16`, { method: 'HEAD', headers: CURL })).status).toBe(200)
  })

  it.each(['/?nocolor', '/qrx16?nocolor', '/dossier/2?couleur=1&nocolor'])(
    'serves %s without a single ANSI sequence (NO_COLOR)',
    async (path) => {
      const response = await fetch(`${await start()}${path}`, { headers: CURL })
      const text = await response.text()

      expect(response.status).toBe(200)
      expect(text).toContain('NAMIBPULSE')
      expect(text).not.toContain('\u001b')
    },
  )

  it.each(['/qrx16/1', '/dossier', '/dossier/99', '/dossier/abc', '/constructor', '/__proto__', '/equipe/1', '/mission/1'])(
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

  it('files an application that joins the shared register', async () => {
    const url = await start()
    const applied = await post(`${url}/postuler`, 'nom=Ada%20Lovelace&role=science')

    expect(applied.status).toBe(201)
    expect(applied.text).toContain('✓ Candidature reçue : dossier n°4, dans la file du QG.')
    expect(applied.text).toContain(`Le site l’affiche déjà en direct : ${url}/acces`)
    expect(applied.text).toContain('ADA LOVELACE · SCIENTIFIQUE')
    expect(applied.text).toContain('action=examiner')
    expect(await (await fetch(`${url}/equipe`, { headers: CURL })).text()).toContain('Ada Lovelace')
  })

  it('answers curl -d without colours too when asked', async () => {
    const response = await fetch(`${await start()}/postuler?nocolor`, { method: 'POST', headers: FORM, body: 'nom=Grace Hopper&role=logistique' })
    const text = await response.text()

    expect(response.status).toBe(201)
    expect(text).toContain('GRACE HOPPER')
    expect(text).not.toContain('\u001b')
  })

  it('walks a dossier through the HQ decisions', async () => {
    const url = await start()

    const reviewed = await post(`${url}/dossier/3`, 'action=examiner')
    expect(reviewed.status).toBe(200)
    expect(reviewed.text).toContain('✓ Décision « examiner » enregistrée par Camille Durand (QG).')
    expect(reviewed.text).toContain("● En cours d'examen")

    const approved = await post(`${url}/dossier/3`, 'action=valider')
    expect(approved.text).toContain('● Compte actif')
    expect(approved.text).not.toContain('DÉCISIONS DU QG')
  })

  it.each([
    ['/dossier/3', 'action=reprendre', 409, 'pas possible au statut actuel'],
    ['/dossier/3', 'action=refuser', 400, 'Un motif est obligatoire'],
    ['/dossier/3', 'action=effacer', 400, 'Action inconnue.'],
    ['/dossier/99', 'action=valider', 404, 'Dossier introuvable.'],
    ['/postuler', 'role=science', 400, 'Indiquez votre nom'],
  ])('refuses POST %s %s with %i', async (path, body, status, message) => {
    const refused = await post(`${await start()}${path}`, body)

    expect(refused.status).toBe(status)
    expect(refused.text).toContain('Transmission refusée')
    expect(refused.text).toContain(message)
  })

  it('does not hide a storage failure behind a refusal', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const broken = { ...liveService(), submit: () => { throw new Error('disque plein') } }

    const response = await fetch(`${await start(broken)}/postuler`, { method: 'POST', headers: FORM, body: 'nom=Ada' })

    expect(response.status).toBe(500)
  })

  it('refuses a non-form body and writes on read-only screens', async () => {
    const url = await start()
    const json = await fetch(`${url}/postuler`, { method: 'POST', headers: CURL, body: '{}' })

    expect(json.status).toBe(415)
    for (const path of ['/equipe', '/postuler/1', '/dossier/3/x', '/']) {
      expect((await fetch(url + path, { method: 'POST', headers: FORM, body: 'nom=Ada' })).status).toBe(405)
    }
  })
})
