// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { CURL, curlGet, curlPost, startStation } from '../testing/terminal-http.ts'
import { liveService } from '../testing/terminal.ts'
import { wantsAnimation, wantsNoColor } from './handler.ts'

const UNBUFFERED = 'x-accel-buffering'

describe('createTerminal', () => {
  it('serves the home screen as UTF-8 plain text to curl', async () => {
    const home = await curlGet(`${(await startStation()).url}/?fixe`)

    expect(home.status).toBe(200)
    expect(home.headers.get('content-type')).toBe('text/plain; charset=utf-8')
    expect(home.headers.get('vary')).toBe('Accept, User-Agent')
    expect(home.text).toContain('NAMIBPULSE')
  })

  it('leaves browsers, the API, health probes and files to the site', async () => {
    const { url } = await startStation()
    const browser = await fetch(url, { headers: { Accept: 'text/html' } })

    expect(await browser.text()).toBe('site')
    expect(browser.headers.get('vary')).toBe('Accept, User-Agent')
    for (const path of ['/api/lifecycle/state', '/healthz', '/assets/app.js']) {
      expect(await (await fetch(url + path, { headers: CURL })).text()).toBe('site')
    }
  })
})

describe('createTerminal screens', () => {
  it.each([
    ['/equipe?fixe', "MEMBRES DE L'EXPÉDITION"],
    ['/acces?fixe', "MEMBRES DE L'EXPÉDITION"],
    ['/qg?fixe', 'SALLE DU QG · STAR COMMAND'],
    ['/hq?fixe', 'SALLE DU QG · STAR COMMAND'],
    ['/aventurier/1?fixe', 'LÉA MARTIN'],
    ['/aventurier/2?fixe', 'Aventurier n°2'],
    ['/aventurier/2/?fixe', 'Aventurier n°2'],
    ['/aventurier/1', 'Léa vit le jour 47 de sa traversée sur sa montre NamibPulse X1 (/montre).'],
    ['/aventurier/1/journee', 'Ici, sa partie d’entraînement repart du jour 1.'],
  ])('serves %s from the shared data', async (path, title) => {
    const screen = await curlGet(`${(await startStation()).url}${path}`)

    expect(screen.status).toBe(200)
    expect(screen.text).toContain(title)
  })

  it('tells only Léa that her real crossing is at day 47', async () => {
    const { url } = await startStation()

    for (const path of ['/aventurier/2', '/aventurier/3/journee']) expect((await curlGet(url + path)).text).not.toContain('jour 47')
  })

  it('serves the still screen by default, ?fixe alike, and animates only on GET ?anime', async () => {
    const { url } = await startStation()
    const animated = await curlGet(`${url}/?anime`)
    const still = await curlGet(url)
    const head = await curlGet(`${url}/equipe?anime`, 'HEAD')

    expect(still.raw).toBe((await curlGet(`${url}/?fixe`)).raw)
    expect(still.text.match(/Léa Martin traverse le Namib/g)).toHaveLength(1)
    expect(animated.headers.get(UNBUFFERED)).toBe('no')
    expect(animated.raw.split('\u001b[12A')).toHaveLength(12)
    expect(animated.text).toContain('COMMANDES')
    expect(still.status).toBe(200)
    expect(still.headers.get(UNBUFFERED)).toBeNull()
    expect(still.raw).not.toContain('\u001b[12A')
    expect(still.text).toContain('COMMANDES')
    expect(head.status).toBe(200)
    expect(head.headers.get(UNBUFFERED)).toBeNull()
    expect(head.raw).toBe('')
  })

  it('ignores the query string and the fragment', async () => {
    expect((await curlGet(`${(await startStation()).url}/?couleur=1&fixe#ancre`)).status).toBe(200)
  })
})

describe('createTerminal errors', () => {
  it('answers unknown screens with a terminal 404 that lists the commands', async () => {
    const { url } = await startStation()

    for (const path of ['/inconnu', '/a/b/c']) {
      const unknown = await curlGet(url + path)
      expect(unknown.status).toBe(404)
      expect(unknown.text).toContain('Cette fréquence ne répond pas')
    }
  })

  it.each(['/mission', '/qrx16', '/dossier/1', '/postuler', '/nouveau', '/aventurier', '/aventurier/99', '/aventurier/abc',
    '/aventurier/1/x', '/aventurier/99/journee', '/aventurier/1/journee/x', '/constructor', '/__proto__', '/equipe/1', '/qg/1'])(
    'answers GET %s with the terminal 404',
    async (path) => {
      expect((await curlGet(`${(await startStation()).url}${path}`)).status).toBe(404)
    },
  )

  it('turns an unexpected failure into a plain-text 500 instead of crashing', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const broken = { ...liveService(), snapshot: () => { throw new Error('base indisponible') } }

    const response = await curlGet((await startStation(broken)).url)

    expect(response.status).toBe(500)
    expect(response.text).toContain('Station momentanément indisponible')
    expect(error).toHaveBeenCalledWith('[terminal] erreur inattendue', expect.any(Error))
  })

  it('refuses writes on read-only screens', async () => {
    const response = await curlGet((await startStation()).url, 'DELETE')

    expect(response.status).toBe(405)
    expect(response.headers.get('allow')).toBe('GET, HEAD')
  })
})

describe('the day screen in GET', () => {
  it('shows day 1 to an active account without creating its run', async () => {
    const { url, game } = await startStation()

    const day = await curlGet(`${url}/aventurier/1/journee?fixe`)

    expect(day.status).toBe(200)
    expect(day.text).toContain('Léa Martin · Jour 1/121')
    expect(day.text).toContain('QUE FAIRE MAINTENANT')
    expect(game.find('demo-member')).toBeNull()
    expect(game.all()).toEqual([])
  })

  it('makes a dossier that is not active wait for the HQ, with the decision to take', async () => {
    const day = await curlGet(`${(await startStation()).url}/aventurier/3/journee?fixe`)

    expect(day.status).toBe(200)
    expect(day.text).toContain('Dossier en attente du QG')
    expect(day.text).toContain('curl -sL -d "action=examiner"')
    expect(day.text).not.toContain('QUE FAIRE MAINTENANT')
  })
})

describe('wantsNoColor', () => {
  it.each([
    ['/?nocolor', true],
    ['/aventurier/1?fixe&nocolor=1', true],
    ['/?couleur=1', false],
    ['/#nocolor', false],
    [undefined, false],
  ])('%s → %s', (url, expected) => {
    expect(wantsNoColor(url)).toBe(expected)
  })

  it.each(['/?nocolor', '/qg?nocolor', '/inconnu?nocolor'])('serves %s still and without a single ANSI sequence', async (path) => {
    const screen = await curlGet(`${(await startStation()).url}${path}`)

    expect(screen.text).toContain('NAMIBPULSE')
    expect(screen.raw).not.toContain('\u001b')
  })

  it('answers curl -d without colours too', async () => {
    const created = await curlPost(`${(await startStation()).url}/nouveau?nocolor`, 'nom=Grace Hopper&role=logistique&jours=5')

    expect(created.status).toBe(201)
    expect(created.text).toContain('GRACE HOPPER')
    expect(created.raw).not.toContain('\u001b')
  })
})

describe('wantsAnimation', () => {
  it.each([
    ['GET', '/?anime', true],
    ['GET', '/qg?a=1&anime=1#x', true],
    ['GET', '/', false],
    ['GET', '/equipe?couleur=1', false],
    ['GET', '/equipe#anime', false],
    ['GET', undefined, false],
    ['GET', '/?anime&fixe', false],
    ['GET', '/?anime&nocolor', false],
    ['HEAD', '/?anime', false],
    ['POST', '/qg?anime', false],
    [undefined, '/?anime', false],
  ])('%s %s → %s', (method, url, expected) => {
    expect(wantsAnimation(method, url)).toBe(expected)
  })
})
