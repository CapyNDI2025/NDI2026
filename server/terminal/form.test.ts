// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { HttpError, sendText } from '../http/respond.ts'
import { startTestServer } from '../testing/http-server.ts'
import { MAX_FORM_BYTES, readForm } from './form.ts'

/** Serveur qui renvoie le formulaire lu, ou le statut de l'erreur levée. */
async function post(body: string, contentType: string): Promise<Response> {
  const { url } = await startTestServer(async (req, res) => {
    try {
      const fields = await readForm(req)
      sendText(res, 200, JSON.stringify(Object.fromEntries(fields)))
    } catch (error) {
      if (!(error instanceof HttpError)) throw error
      sendText(res, error.status, error.message)
    }
  })
  return fetch(url, { method: 'POST', headers: { 'Content-Type': contentType }, body })
}

describe('readForm', () => {
  it('parses a curl -d body, charset included', async () => {
    const response = await post('nom=L%C3%A9a&role=science', 'application/x-www-form-urlencoded; charset=utf-8')

    await expect(response.json()).resolves.toEqual({ nom: 'Léa', role: 'science' })
  })

  it('refuses another content type with 415', async () => {
    const response = await post('{"nom":"Léa"}', 'application/json')

    expect(response.status).toBe(415)
    await expect(response.text()).resolves.toContain('curl -d')
  })

  it('refuses an oversized form with 413', async () => {
    const response = await post(`nom=${'x'.repeat(MAX_FORM_BYTES)}`, 'application/x-www-form-urlencoded')

    expect(response.status).toBe(413)
  })
})
