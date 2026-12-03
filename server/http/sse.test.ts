// @vitest-environment node
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { createEventHub, type EventHub } from './sse.ts'

let server: Server | null = null
let hub: EventHub | null = null
const readers: ReadableStreamDefaultReader<Uint8Array>[] = []
const decoder = new TextDecoder()

async function start(heartbeatMs?: number): Promise<{ url: string; hub: EventHub }> {
  const created = createEventHub({ heartbeatMs })
  hub = created
  server = createServer((req, res) => created.connect(req, res))
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return { url: `http://127.0.0.1:${port}`, hub: created }
}

async function open(url: string): Promise<{ response: Response; reader: ReadableStreamDefaultReader<Uint8Array> }> {
  const response = await fetch(url)
  const reader = (response.body as ReadableStream<Uint8Array>).getReader()
  readers.push(reader)
  return { response, reader }
}

/** Lit le flux jusqu'à ce que `expected` apparaisse, renvoie tout le texte reçu. */
async function readUntil(reader: ReadableStreamDefaultReader<Uint8Array>, expected: string): Promise<string> {
  let text = ''
  while (!text.includes(expected)) {
    const { done, value } = await reader.read()
    if (done) {
      throw new Error(`Flux terminé avant "${expected}" : ${text}`)
    }
    text += decoder.decode(value, { stream: true })
  }
  return text
}

async function waitFor(condition: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !condition(); i++) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  expect(condition()).toBe(true)
}

afterEach(async () => {
  await Promise.all(readers.splice(0).map((reader) => reader.cancel().catch(() => undefined)))
  hub?.close()
  hub = null
  server?.closeAllConnections()
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()))
  server = null
})

describe('createEventHub', () => {
  it('opens an event stream with the expected headers and a connected comment', async () => {
    const { url, hub: h } = await start()

    const { response, reader } = await open(url)
    await readUntil(reader, ': connected\n\n')

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/event-stream; charset=utf-8')
    expect(response.headers.get('cache-control')).toBe('no-cache, no-transform')
    expect(response.headers.get('connection')).toBe('keep-alive')
    expect(response.headers.get('x-accel-buffering')).toBe('no')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(h.size()).toBe(1)
  })

  it('broadcasts a named JSON event to every client', async () => {
    const { url, hub: h } = await start()
    const first = await open(url)
    const second = await open(url)
    await readUntil(first.reader, ': connected')
    await readUntil(second.reader, ': connected')
    await waitFor(() => h.size() === 2)

    h.broadcast('request-validated', { id: 'r1', ok: true })

    const expected = 'event: request-validated\ndata: {"id":"r1","ok":true}\n\n'
    expect(await readUntil(first.reader, expected)).toContain(expected)
    expect(await readUntil(second.reader, expected)).toContain(expected)
  })

  it('sends heartbeat comments and stops the timer when the last client leaves', async () => {
    const { url, hub: h } = await start(20)
    const { reader } = await open(url)

    await readUntil(reader, ': ping\n\n')
    await reader.cancel()
    await waitFor(() => h.size() === 0)
    expect(h.size()).toBe(0)
  })

  it('removes a client when it disconnects', async () => {
    const { url, hub: h } = await start()
    const { reader } = await open(url)
    await readUntil(reader, ': connected')
    expect(h.size()).toBe(1)

    await reader.cancel()

    await waitFor(() => h.size() === 0)
    expect(() => h.broadcast('after', {})).not.toThrow()
  })

  it('keeps the heartbeat running while another client remains', async () => {
    const { url, hub: h } = await start(20)
    const first = await open(url)
    const second = await open(url)
    await readUntil(second.reader, ': connected')
    await waitFor(() => h.size() === 2)

    await first.reader.cancel()
    await waitFor(() => h.size() === 1)

    expect(await readUntil(second.reader, ': ping\n\n')).toContain(': ping')
  })

  it('restarts the heartbeat for a client connecting after all others left', async () => {
    const { url, hub: h } = await start(20)
    const first = await open(url)
    await readUntil(first.reader, ': connected')
    await first.reader.cancel()
    await waitFor(() => h.size() === 0)

    const second = await open(url)

    expect(await readUntil(second.reader, ': ping\n\n')).toContain(': ping')
  })

  it('ends every stream on close()', async () => {
    const { url, hub: h } = await start()
    const { reader } = await open(url)
    await readUntil(reader, ': connected')

    h.close()

    expect(h.size()).toBe(0)
    await expect(readUntil(reader, 'never')).rejects.toThrow('Flux terminé')
  })

  it('rejects event names that could inject SSE fields', async () => {
    const { hub: h } = await start()

    expect(() => h.broadcast('bad\nevent: evil', {})).toThrow(Error)
    expect(() => h.broadcast('bad\rname', {})).toThrow(Error)
    expect(() => h.broadcast('', {})).toThrow(Error)
  })
})
