import type { IncomingMessage, ServerResponse } from 'node:http'

/** En-têtes de sécurité (CSP, anti-framing, nosniff, referrer, permissions) appliqués à toutes les réponses. */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; " +
    "font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://contents.mediadecathlon.com; connect-src 'self'; " +
    "object-src 'none'; frame-ancestors 'none'; base-uri 'self';",
}

/** Taille maximale d'un corps de requête JSON (protection contre les abus). */
export const MAX_BODY_BYTES = 64 * 1024

/** Erreur HTTP métier : le message est destiné au client. */
export class HttpError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'HttpError'
    this.status = status
  }
}

export function applySecurityHeaders(res: ServerResponse): void {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    res.setHeader(name, value)
  }
}

export function sendText(
  res: ServerResponse,
  status: number,
  text: string,
  contentType = 'text/plain; charset=utf-8',
): void {
  applySecurityHeaders(res)
  res.writeHead(status, { 'Content-Type': contentType, 'Cache-Control': 'no-store' })
  res.end(text)
}

export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  sendText(res, status, JSON.stringify(body), 'application/json; charset=utf-8')
}

/** Méthode et URL pour les journaux, entre guillemets JSON : aucun saut de ligne ne peut y être injecté. */
function requestLine(res: ServerResponse): string {
  return JSON.stringify(`${res.req.method} ${res.req.url}`)
}

/**
 * Répond avec le statut d'une `HttpError`, ou 500 sans divulguer le détail d'une erreur inattendue,
 * journalisée avec la méthode et l'URL. En-têtes déjà partis : la réponse est coupée.
 */
export function sendError(res: ServerResponse, error: unknown): void {
  if (error instanceof HttpError && !res.headersSent) {
    sendJson(res, error.status, { error: error.message })
    return
  }
  console.error(`[server] erreur inattendue sur ${requestLine(res)}`, error)
  if (res.headersSent) {
    res.destroy()
    return
  }
  sendJson(res, 500, { error: 'Erreur interne du serveur' })
}

/** Lit et parse un corps JSON borné à `maxBytes`. Lève une `HttpError` 400, 413 ou 415. */
export async function readJsonBody(req: IncomingMessage, maxBytes = MAX_BODY_BYTES): Promise<unknown> {
  const contentType = req.headers['content-type'] ?? ''
  if (!contentType.startsWith('application/json')) {
    throw new HttpError(415, 'Content-Type application/json attendu')
  }
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk))
    size += buffer.length
    if (size > maxBytes) {
      throw new HttpError(413, 'Corps de requête trop volumineux')
    }
    chunks.push(buffer)
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  if (raw.trim() === '') {
    throw new HttpError(400, 'Corps JSON attendu')
  }
  try {
    return JSON.parse(raw)
  } catch {
    throw new HttpError(400, 'JSON invalide')
  }
}
