// @vitest-environment node
import type { IncomingMessage, RequestListener } from 'node:http'
import { Readable } from 'node:stream'
import { describe, expect, it, vi } from 'vitest'
import { startTestServer } from '../testing/http-server.ts'
import { HttpError, readJsonBody, SECURITY_HEADERS, sendError, sendJson, sendText } from './respond.ts'

async function serve(listener: RequestListener): Promise<string> {
  return (await startTestServer(listener)).url
}

/** Serveur d'écho : renvoie le corps JSON lu, ou l'erreur levée par `readJsonBody`. */
async function serveEcho(maxBytes?: number): Promise<string> {
  return serve((req, res) => {
    readJsonBody(req, maxBytes).then(
      (body) => sendJson(res, 200, { body }),
      (error: unknown) => sendError(res, error),
    )
  })
}

function postJson(url: string, body: string, contentType = 'application/json'): Promise<Response> {
  return fetch(url, { method: 'POST', headers: { 'Content-Type': contentType }, body })
}

describe('sendJson / sendText', () => {
  it('serializes JSON with security headers and no caching', async () => {
    const url = await serve((_req, res) => sendJson(res, 201, { ok: true }))

    const response = await fetch(url)

    expect(response.status).toBe(201)
    expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8')
    expect(response.headers.get('cache-control')).toBe('no-store')
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      expect(response.headers.get(name)).toBe(value)
    }
    expect(SECURITY_HEADERS['Content-Security-Policy']).toContain("img-src 'self' data: https://contents.mediadecathlon.com;")
    await expect(response.json()).resolves.toEqual({ ok: true })
  })

  it('sends plain UTF-8 text by default', async () => {
    const url = await serve((_req, res) => sendText(res, 200, 'Expédition prête'))

    const response = await fetch(url)

    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8')
    await expect(response.text()).resolves.toBe('Expédition prête')
  })
})

describe('sendError', () => {
  it('exposes the message of an HttpError', async () => {
    const url = await serve((_req, res) => sendError(res, new HttpError(404, 'Compte introuvable')))

    const response = await fetch(url)

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: 'Compte introuvable' })
  })

  it('hides unexpected errors behind a generic 500 and logs them with the method and URL', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const url = await serve((_req, res) => sendError(res, new Error('détail interne')))

    const response = await fetch(`${url}/api/boom?step=2`)

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({ error: 'Erreur interne du serveur' })
    expect(consoleSpy).toHaveBeenCalledWith('[server] erreur inattendue sur "GET /api/boom?step=2"', expect.any(Error))
  })

  it('logs and cuts the response when its headers are already sent', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const url = await serve((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain' })
      res.write('partiel')
      sendError(res, new HttpError(404, 'trop tard'))
    })

    await expect(fetch(url).then((response) => response.text())).rejects.toThrow(TypeError)
    expect(consoleSpy).toHaveBeenCalledWith('[server] erreur inattendue sur "GET /"', expect.any(HttpError))
  })
})

describe('readJsonBody', () => {
  it('parses a JSON body', async () => {
    const url = await serveEcho()

    const response = await postJson(url, '{"name":"Léa"}')

    await expect(response.json()).resolves.toEqual({ body: { name: 'Léa' } })
  })

  it.each([
    ['a wrong content type', 'text/plain', '{}', 415, 'Content-Type application/json attendu'],
    ['an empty body', 'application/json', '   ', 400, 'Corps JSON attendu'],
    ['malformed JSON', 'application/json', '{nope', 400, 'JSON invalide'],
  ])('rejects %s', async (_label, contentType, body, status, message) => {
    const url = await serveEcho()

    const response = await postJson(url, body, contentType)

    expect(response.status).toBe(status)
    await expect(response.json()).resolves.toEqual({ error: message })
  })

  it('rejects a body larger than the limit', async () => {
    const url = await serveEcho(16)

    const response = await postJson(url, JSON.stringify({ text: 'x'.repeat(64) }))

    expect(response.status).toBe(413)
  })

  it('accepts string chunks from a text-decoded stream', async () => {
    const request = fakeRequest(['{"step":', '2}'], { 'content-type': 'application/json; charset=utf-8' })

    await expect(readJsonBody(request)).resolves.toEqual({ step: 2 })
  })

  it('rejects a request without content type', async () => {
    await expect(readJsonBody(fakeRequest(['{}'], {}))).rejects.toMatchObject({ status: 415 })
  })
})

function fakeRequest(chunks: readonly string[], headers: Readonly<Record<string, string>>): IncomingMessage {
  return Object.assign(Readable.from(chunks), { headers }) as unknown as IncomingMessage
}
