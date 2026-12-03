// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { startTestServer } from './http-server.ts'

describe('startTestServer', () => {
  it('serves requests on an ephemeral loopback port', async () => {
    const { url } = await startTestServer((_req, res) => res.end('pong'))

    const response = await fetch(url)

    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/)
    expect(await response.text()).toBe('pong')
  })

  it('stops accepting connections once closed, and close() is idempotent', async () => {
    const { url, close } = await startTestServer((_req, res) => res.end('pong'))

    await Promise.all([close(), close()])

    await expect(fetch(url)).rejects.toThrow('fetch failed')
  })
})
