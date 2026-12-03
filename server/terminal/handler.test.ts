// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { sendText } from '../http/respond.ts'
import { startTestServer } from '../testing/http-server.ts'
import { expectTerminalText, readOnlyService } from '../testing/terminal.ts'
import { createTerminal } from './handler.ts'

const CURL = { 'User-Agent': 'curl/8.5.0', Accept: '*/*' }

/** Le terminal devant un faux site qui répond « site » à tout ce qu'il laisse passer. */
async function start(): Promise<string> {
  const terminal = createTerminal({ service: readOnlyService() })
  const server = await startTestServer((req, res) => {
    if (!terminal(req, res)) sendText(res, 200, 'site')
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
    ['/mission', 'Cockpit de Léa'],
    ['/equipe', "MEMBRES DE L'EXPÉDITION"],
    ['/dossier/2', 'Dossier n°2'],
    ['/dossier/2/', 'Dossier n°2'],
  ])('serves %s from the shared data', async (path, title) => {
    const response = await fetch(`${await start()}${path}`, { headers: CURL })

    expect(response.status).toBe(200)
    expect(expectTerminalText(await response.text())).toContain(title)
  })

  it.each(['/dossier', '/dossier/99', '/dossier/abc', '/constructor', '/__proto__', '/equipe/1', '/mission/1'])(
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

  it('refuses writes on read-only screens', async () => {
    const response = await fetch(await start(), { method: 'DELETE', headers: CURL })

    expect(response.status).toBe(405)
    expect(response.headers.get('allow')).toBe('GET, HEAD')
  })
})
