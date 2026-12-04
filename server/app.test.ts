// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp, type AppOptions } from './app.ts'
import { sendJson, sendText } from './http/respond.ts'
import { startTestServer } from './testing/http-server.ts'

let distDir = ''

beforeEach(() => {
  distDir = mkdtempSync(join(tmpdir(), 'ndi-app-'))
  mkdirSync(join(distDir, 'assets'))
  writeFileSync(join(distDir, 'index.html'), '<html>spa</html>')
  writeFileSync(join(distDir, 'assets', 'app.js'), 'console.warn(1)')
})

afterEach(() => {
  rmSync(distDir, { recursive: true, force: true })
})

async function start(options: Partial<AppOptions> = {}): Promise<string> {
  const app = createApp({
    distDir,
    revision: 'dev',
    registerRoutes: (router) => {
      router.get('/api/ping', (_req, res) => sendJson(res, 200, { pong: true }))
      router.post('/api/echo', (_req, res) => sendJson(res, 200, { echoed: true }))
    },
    ...options,
  })
  return (await startTestServer((req, res) => void app(req, res))).url
}

describe('createApp health probes', () => {
  it('answers /healthz in plain text', async () => {
    const response = await fetch(`${await start()}/healthz`)

    expect(response.status).toBe(200)
    await expect(response.text()).resolves.toBe('ok')
  })

  it('does not treat a non-GET request as a health check', async () => {
    const response = await fetch(`${await start()}/healthz`, { method: 'POST' })

    expect(response.status).toBe(404)
  })

  it.each([
    ['the default revision', {}, 'dev'],
    ['the provided revision', { revision: 'sha1234' }, 'sha1234'],
  ])('answers /api/health in JSON with %s', async (_label, options, revision) => {
    const response = await fetch(`${await start(options)}/api/health`)

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ status: 'ok', revision })
  })

  it('ignores the query string and the fragment of a probe', async () => {
    const response = await fetch(`${await start()}/healthz?sonde=1#haut`)

    await expect(response.text()).resolves.toBe('ok')
  })
})

describe('createApp routes and files', () => {
  it('serves routes registered by registerRoutes', async () => {
    const response = await fetch(`${await start()}/api/ping`)

    await expect(response.json()).resolves.toEqual({ pong: true })
  })

  it('returns a JSON 404 for unknown API paths', async () => {
    const response = await fetch(`${await start()}/api/nope`)

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: 'not_found' })
  })

  it('serves static assets and falls back to index.html for SPA routes', async () => {
    const url = await start()

    const asset = await fetch(`${url}/assets/app.js`)
    const spa = await fetch(`${url}/espace/membre`)

    await expect(asset.text()).resolves.toBe('console.warn(1)')
    expect(spa.status).toBe(200)
    await expect(spa.text()).resolves.toBe('<html>spa</html>')
  })

  it('returns a text 404 for a missing file with an extension', async () => {
    const response = await fetch(`${await start()}/missing.png`)

    expect(response.status).toBe(404)
    await expect(response.text()).resolves.toBe('Not found')
  })
})

describe('createApp mutations and the terminal', () => {
  it('returns 429 on a refused POST but never limits a GET', async () => {
    const url = await start({ allowMutation: () => false })

    const post = await fetch(`${url}/api/echo`, { method: 'POST' })
    const get = await fetch(`${url}/api/ping`)

    expect(post.status).toBe(429)
    await expect(post.json()).resolves.toEqual({ error: 'rate_limited' })
    expect(get.status).toBe(200)
  })

  it('answers a refused terminal POST in plain text', async () => {
    const url = await start({ allowMutation: () => false })

    const post = await fetch(`${url}/aventurier/1`, { method: 'POST' })

    expect(post.status).toBe(429)
    await expect(post.text()).resolves.toContain('Trop de transmissions')
  })

  it('lets the terminal answer first and falls back to the site when it declines', async () => {
    const url = await start({
      terminal: (req, res) => {
        if (req.url !== '/terminal') return false
        sendText(res, 200, 'texte')
        return true
      },
    })

    await expect((await fetch(`${url}/terminal`)).text()).resolves.toBe('texte')
    await expect((await fetch(`${url}/api/ping`)).json()).resolves.toEqual({ pong: true })
  })

  it('lets POST through when allowMutation allows it or is absent', async () => {
    const allowed = await fetch(`${await start({ allowMutation: () => true })}/api/echo`, { method: 'POST' })
    await expect(allowed.json()).resolves.toEqual({ echoed: true })

    const open = await fetch(`${await start()}/api/echo`, { method: 'POST' })
    await expect(open.json()).resolves.toEqual({ echoed: true })
  })
})
