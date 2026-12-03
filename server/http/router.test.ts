// @vitest-environment node
import { createServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HttpError, sendJson } from './respond.ts'
import { createRouter, type Router } from './router.ts'

let server: Server | null = null

async function serve(router: Router, tweak: (req: IncomingMessage) => void = () => undefined): Promise<string> {
  server = createServer((req, res) => {
    tweak(req)
    void router.handle(req, res).then((handled) => handled || res.writeHead(404).end('not-handled'))
  })
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return `http://127.0.0.1:${port}`
}

afterEach(async () => {
  vi.restoreAllMocks()
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()))
  server = null
})

describe('createRouter', () => {
  it('matches static and parameterized segments, decoding params', async () => {
    const router = createRouter().get('/api/accounts/:id/events/:kind', (_req, res, params) =>
      sendJson(res, 200, params),
    )
    const url = await serve(router)

    const response = await fetch(`${url}/api/accounts/a%20b/events/x%2Fy`)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ id: 'a b', kind: 'x/y' })
  })

  it('ignores the query string and trailing slash', async () => {
    const url = await serve(createRouter().get('/ping', (_req, res) => sendJson(res, 200, { ok: true })))

    expect((await fetch(`${url}/ping?x=1`)).status).toBe(200)
    expect((await fetch(`${url}/ping/`)).status).toBe(200)
  })

  it('returns false (not handled) for an unknown path or segment count', async () => {
    const url = await serve(createRouter().get('/a/:id', (_req, res) => sendJson(res, 200, {})))

    expect(await (await fetch(`${url}/b/1`)).text()).toBe('not-handled')
    expect(await (await fetch(`${url}/a`)).text()).toBe('not-handled')
    expect(await (await fetch(`${url}/a/1/2`)).text()).toBe('not-handled')
  })

  it('answers 405 with the Allow header when the method differs', async () => {
    const router = createRouter()
      .get('/r', (_req, res) => sendJson(res, 200, {}))
      .post('/r', (_req, res) => sendJson(res, 200, {}))
      .post('/only-post', (_req, res) => sendJson(res, 200, {}))
    const url = await serve(router)

    const put = await fetch(`${url}/r`, { method: 'PUT' })
    const get = await fetch(`${url}/only-post`)

    expect(put.status).toBe(405)
    expect(put.headers.get('allow')).toBe('GET, POST, HEAD')
    expect(get.status).toBe(405)
    expect(get.headers.get('allow')).toBe('POST')
  })

  it('treats HEAD as GET', async () => {
    const url = await serve(createRouter().get('/h', (_req, res) => sendJson(res, 200, { ok: 1 })))

    const response = await fetch(`${url}/h`, { method: 'HEAD' })

    expect(response.status).toBe(200)
    expect(await response.text()).toBe('')
  })

  it('dispatches POST and supports chaining', async () => {
    const router = createRouter()
    expect(router.get('/x', () => undefined)).toBe(router)
    router.post('/p', (_req, res) => sendJson(res, 201, { created: true }))
    const url = await serve(router)

    expect((await fetch(`${url}/p`, { method: 'POST' })).status).toBe(201)
  })

  it.each([
    ['url', (req: IncomingMessage) => void (req.url = undefined)],
    ['method', (req: IncomingMessage) => void (req.method = undefined)],
  ])('defaults to GET on / when the request has no %s', async (_field, tweak) => {
    const url = await serve(createRouter().get('/', (_req, res) => sendJson(res, 200, { ok: true })), tweak)

    expect((await fetch(`${url}/`)).status).toBe(200)
  })

  it('answers 400 on a malformed percent-encoded parameter', async () => {
    const url = await serve(createRouter().get('/a/:id', (_req, res) => sendJson(res, 200, {})))

    const response = await fetch(`${url}/a/%E0%A4%A`)

    expect(response.status).toBe(400)
  })

  it('maps a thrown HttpError to its status, and unknown errors to 500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const router = createRouter()
      .get('/teapot', () => {
        throw new HttpError(418, 'théière')
      })
      .get('/boom', async () => {
        throw new Error('secret')
      })
    const url = await serve(router)

    const teapot = await fetch(`${url}/teapot`)
    const boom = await fetch(`${url}/boom`)

    expect(teapot.status).toBe(418)
    expect(await teapot.json()).toEqual({ error: 'théière' })
    expect(boom.status).toBe(500)
    expect(await boom.text()).not.toContain('secret')
  })
})
