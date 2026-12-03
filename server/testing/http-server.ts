import { createServer, type RequestListener } from 'node:http'
import type { AddressInfo } from 'node:net'
import { onTestFinished } from 'vitest'

export interface TestServer {
  readonly url: string
  readonly close: () => Promise<void>
}

/**
 * Démarre un serveur HTTP de test sur un port éphémère (127.0.0.1) et enregistre
 * sa fermeture automatique à la fin du test en cours (connexions ouvertes comprises).
 */
export async function startTestServer(listener: RequestListener): Promise<TestServer> {
  const server = createServer(listener)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  let closing: Promise<void> | null = null
  const close = (): Promise<void> => {
    closing ??= new Promise<void>((resolve) => {
      server.close(() => resolve())
      server.closeAllConnections()
    })
    return closing
  }
  onTestFinished(close)
  return { url: `http://127.0.0.1:${port}`, close }
}
