// @vitest-environment node
import fs from 'node:fs'
import { createServer, type IncomingMessage, request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createStaticHandler } from './static.ts'

let server: Server | null = null
let tmp: string | null = null

/** Racine servie : `<tmp>/site` (index.html, assets/app.js) ; `<tmp>/secret.txt` est hors racine. */
async function serveSite(tweak: (req: IncomingMessage) => void = () => undefined): Promise<string> {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ndi-static-'))
  const root = path.join(tmp, 'site')
  fs.mkdirSync(path.join(root, 'assets'), { recursive: true })
  fs.writeFileSync(path.join(root, 'index.html'), '<h1>home</h1>')
  fs.writeFileSync(path.join(root, 'assets', 'app.js'), 'console.warn(1)')
  fs.writeFileSync(path.join(root, 'blob.xyz'), 'bin')
  fs.writeFileSync(path.join(tmp, 'secret.txt'), 'SECRET')
  const handler = createStaticHandler(root)
  server = createServer((req, res) => {
    tweak(req)
    handler(req, res).then((handled) => {
      if (!handled) {
        res.writeHead(404)
        res.end('not-handled')
      }
    })
  })
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve))
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

/** Requête avec chemin brut (fetch normalise `..`, ce qui masquerait l'attaque). */
function rawGet(base: string, rawPath: string, method = 'GET'): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const { port } = new URL(base)
    const req = request({ host: '127.0.0.1', port, path: rawPath, method }, (res) => {
      let body = ''
      res.on('data', (chunk) => (body += String(chunk)))
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body }))
    })
    req.on('error', reject)
    req.end()
  })
}

afterEach(async () => {
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()))
  server = null
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true })
  tmp = null
})

describe('createStaticHandler', () => {
  it('serves index.html at the root with security and no-cache headers', async () => {
    const url = await serveSite()

    const response = await fetch(`${url}/`)

    expect(response.status).toBe(200)
    expect(await response.text()).toBe('<h1>home</h1>')
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8')
    expect(response.headers.get('cache-control')).toBe('no-cache')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
  })

  it('serves assets as immutable with the right content type', async () => {
    const url = await serveSite()

    const response = await fetch(`${url}/assets/app.js?v=1`)

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/javascript; charset=utf-8')
    expect(response.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
  })

  it('falls back to application/octet-stream for unknown extensions', async () => {
    const url = await serveSite()

    const response = await fetch(`${url}/blob.xyz`)

    expect(response.headers.get('content-type')).toBe('application/octet-stream')
  })

  it('answers HEAD with headers and no body', async () => {
    const url = await serveSite()

    const response = await fetch(`${url}/assets/app.js`, { method: 'HEAD' })

    expect(response.status).toBe(200)
    expect(response.headers.get('content-length')).toBe('15')
    expect(await response.text()).toBe('')
  })

  it('falls back to index.html for extensionless unknown paths and directories', async () => {
    const url = await serveSite()

    expect(await (await fetch(`${url}/some/spa/route`)).text()).toBe('<h1>home</h1>')
    expect(await (await fetch(`${url}/assets`)).text()).toBe('<h1>home</h1>')
  })

  it('serves index.html when the request has no url', async () => {
    const url = await serveSite((req) => void (req.url = undefined))

    expect(await (await fetch(`${url}/anything`)).text()).toBe('<h1>home</h1>')
  })

  it('returns false for a missing file with an extension', async () => {
    const url = await serveSite()

    expect(await (await fetch(`${url}/missing.js`)).text()).toBe('not-handled')
  })

  it('returns false for non GET/HEAD methods', async () => {
    const url = await serveSite()

    expect(await (await fetch(`${url}/`, { method: 'POST' })).text()).toBe('not-handled')
  })

  it('returns false when index.html is missing', async () => {
    const url = await serveSite()
    fs.rmSync(path.join(tmp ?? '', 'site', 'index.html'))

    expect(await (await fetch(`${url}/spa`)).text()).toBe('not-handled')
  })

  it.each([
    '/../secret.txt',
    '/assets/../../secret.txt',
    '/%2e%2e/secret.txt',
    '/%2e%2e%2fsecret.txt',
    '/..%2fsecret.txt',
    '/assets/%2e%2e/%2e%2e/secret.txt',
    '//etc/passwd',
    '/%2fetc%2fpasswd',
  ])('never leaks files outside the root: %s', async (rawPath) => {
    const url = await serveSite()

    const { status, body } = await rawGet(url, rawPath)

    expect(body).not.toContain('SECRET')
    expect(body).not.toContain('root:')
    expect([200, 404]).toContain(status)
  })

  it.each(['/index.html%00.png', '/%00', '/%E0%A4%A'])('rejects null bytes and bad encoding: %s', async (rawPath) => {
    const url = await serveSite()

    const { body } = await rawGet(url, rawPath)

    expect(body).toBe('not-handled')
  })
})
