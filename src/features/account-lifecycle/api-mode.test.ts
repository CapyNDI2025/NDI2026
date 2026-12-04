import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { detectApiMode } from './api-mode.ts'

const BASE_URL = 'https://ndi.example'
const HEALTH_URL = `${BASE_URL}/api/health`

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** Requête qui ne répond jamais, sauf une annulation via le signal (AbortController). */
function hangingFetch(): typeof fetch {
  return vi.fn<typeof fetch>(
    (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'))
        })
      }),
  )
}

describe('detectApiMode', () => {
  describe('responses', () => {
    it.each([
      ['200 with status ok', 200, { status: 'ok' }, 'http'],
      ['200 with status ok and a revision', 200, { status: 'ok', revision: 'sha1234' }, 'http'],
      ['200 with a body that is not status ok', 200, { status: 'down' }, 'local'],
      ['200 with JSON null', 200, null, 'local'],
      ['500 server error', 500, { status: 'ok' }, 'local'],
    ] as const)('returns %s', async (_label, status, body, expected) => {
      const fetchFn = vi.fn<typeof fetch>(() => Promise.resolve(jsonResponse(status, body)))

      await expect(detectApiMode(fetchFn, BASE_URL)).resolves.toBe(expected)
      expect(fetchFn).toHaveBeenCalledWith(HEALTH_URL, expect.objectContaining({ signal: expect.any(AbortSignal) }))
    })

    it('returns local when the 200 body is not valid JSON', async () => {
      const fetchFn = vi.fn<typeof fetch>(() =>
        Promise.resolve(new Response('<html>mauvais serveur</html>', { status: 200 })),
      )

      await expect(detectApiMode(fetchFn, BASE_URL)).resolves.toBe('local')
    })

    it('returns local when the network request rejects', async () => {
      const fetchFn = vi.fn<typeof fetch>(() => Promise.reject(new TypeError('Failed to fetch')))

      await expect(detectApiMode(fetchFn, BASE_URL)).resolves.toBe('local')
    })
  })

  describe('timeout', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('aborts a pending request after 1500 ms by default and returns local', async () => {
      const pending = detectApiMode(hangingFetch(), BASE_URL)

      await vi.advanceTimersByTimeAsync(1499)
      expect(vi.getTimerCount()).toBe(1)

      await vi.advanceTimersByTimeAsync(1)
      await expect(pending).resolves.toBe('local')
      expect(vi.getTimerCount()).toBe(0)
    })

    it('honours a custom timeout', async () => {
      const pending = detectApiMode(hangingFetch(), BASE_URL, 200)

      await vi.advanceTimersByTimeAsync(200)

      await expect(pending).resolves.toBe('local')
      expect(vi.getTimerCount()).toBe(0)
    })

    it('clears the timer when the response arrives before the timeout', async () => {
      const fetchFn = vi.fn<typeof fetch>(() => Promise.resolve(jsonResponse(200, { status: 'ok' })))

      await expect(detectApiMode(fetchFn, BASE_URL)).resolves.toBe('http')
      expect(vi.getTimerCount()).toBe(0)
    })

    it('clears the timer when the request rejects before the timeout', async () => {
      const fetchFn = vi.fn<typeof fetch>(() => Promise.reject(new TypeError('Failed to fetch')))

      await expect(detectApiMode(fetchFn, BASE_URL)).resolves.toBe('local')
      expect(vi.getTimerCount()).toBe(0)
    })
  })
})
