import type { IncomingMessage } from 'node:http'
import { HttpError } from '../http/respond.ts'

/** Un formulaire curl tient en quelques centaines d'octets : au-delà, la requête est refusée. */
export const MAX_FORM_BYTES = 2048

/** Lit un corps `application/x-www-form-urlencoded` (celui de `curl -d`). Lève une `HttpError` 413 ou 415. */
export async function readForm(req: IncomingMessage): Promise<URLSearchParams> {
  const type = String(req.headers['content-type']).replace(/;.*$/s, '').trim()
  if (type !== 'application/x-www-form-urlencoded') {
    throw new HttpError(415, 'Envoyez un formulaire avec curl -d "cle=valeur".')
  }
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    const buffer = Buffer.from(chunk)
    size += buffer.length
    if (size > MAX_FORM_BYTES) throw new HttpError(413, 'Formulaire trop volumineux.')
    chunks.push(buffer)
  }
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'))
}
