import type { IncomingMessage, ServerResponse } from 'node:http'
import { applySecurityHeaders } from './respond.ts'

export interface EventHub {
  /** Ouvre un flux text/event-stream (no-cache, keep-alive, SECURITY_HEADERS), garde la réponse, la retire à la fermeture de la requête. */
  readonly connect: (req: IncomingMessage, res: ServerResponse) => void
  /** Envoie `event: <name>\ndata: <JSON>\n\n` à tous les clients connectés. */
  readonly broadcast: (name: string, data: unknown) => void
  readonly size: () => number
  /** Termine toutes les connexions et arrête le heartbeat. */
  readonly close: () => void
}

const DEFAULT_HEARTBEAT_MS = 25_000

export function createEventHub(options: { readonly heartbeatMs?: number } = {}): EventHub {
  const heartbeatMs = options.heartbeatMs ?? DEFAULT_HEARTBEAT_MS
  const clients = new Set<ServerResponse>()
  let timer: NodeJS.Timeout | null = null

  function write(payload: string): void {
    for (const client of clients) {
      client.write(payload)
    }
  }

  function stopHeartbeat(): void {
    if (timer !== null) {
      clearInterval(timer)
      timer = null
    }
  }

  function startHeartbeat(): void {
    if (timer === null) {
      timer = setInterval(() => write(': ping\n\n'), heartbeatMs)
      timer.unref()
    }
  }

  function connect(req: IncomingMessage, res: ServerResponse): void {
    applySecurityHeaders(res)
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    res.write(': connected\n\n')
    clients.add(res)
    startHeartbeat()
    req.on('close', () => {
      clients.delete(res)
      if (clients.size === 0) {
        stopHeartbeat()
      }
    })
  }

  function broadcast(name: string, data: unknown): void {
    if (name === '' || /[\r\n]/.test(name)) {
      throw new Error("Nom d'événement SSE invalide")
    }
    write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`)
  }

  function close(): void {
    stopHeartbeat()
    for (const client of clients) {
      client.end()
    }
    clients.clear()
  }

  return { connect, broadcast, size: () => clients.size, close }
}
