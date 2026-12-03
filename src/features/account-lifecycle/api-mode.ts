export type ApiMode = 'http' | 'local'

const DEFAULT_TIMEOUT_MS = 1500

function isHealthyBody(body: unknown): boolean {
  return typeof body === 'object' && body !== null && 'status' in body && body.status === 'ok'
}

async function probeHealth(fetchFn: typeof fetch, url: string, signal: AbortSignal): Promise<ApiMode> {
  const response = await fetchFn(url, { signal })
  if (response.status !== 200) {
    return 'local'
  }
  const body: unknown = await response.json()
  return isHealthyBody(body) ? 'http' : 'local'
}

/**
 * Choisit le mode de l'application : `http` si le serveur répond sain sur
 * `/api/health`, `local` dans tous les autres cas (erreur réseau, timeout,
 * statut différent de 200, JSON invalide).
 */
export async function detectApiMode(
  fetchFn: typeof fetch,
  baseUrl: string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<ApiMode> {
  const controller = new AbortController()
  const timer = setTimeout(() => {
    controller.abort()
  }, timeoutMs)
  try {
    return await probeHealth(fetchFn, `${baseUrl}/api/health`, controller.signal)
  } catch {
    return 'local'
  } finally {
    clearTimeout(timer)
  }
}
