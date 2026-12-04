import { readFile, stat } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import { applySecurityHeaders } from './respond.ts'
import { pathOf } from './path.ts'

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
}

const IMMUTABLE = 'public, max-age=31536000, immutable'

/** Décode le chemin de la requête ; null si mal encodé ou contenant un octet nul. */
function decodePathname(url: string): string | null {
  const raw = pathOf(url)
  try {
    const decoded = decodeURIComponent(raw)
    return decoded.includes('\0') ? null : decoded
  } catch {
    return null
  }
}

/** Résout `pathname` sous `root` ; null si le résultat sort de `root`. */
function resolveInside(root: string, pathname: string): string | null {
  const target = path.resolve(root, `./${pathname}`)
  return target.startsWith(root + path.sep) ? target : null
}

/** « Aucun fichier à ce chemin » ; toute autre erreur (EACCES, EIO, ELOOP…) remonte et donne une 500. */
const NO_FILE_CODES: ReadonlySet<string | undefined> = new Set(['ENOENT', 'ENOTDIR', 'EISDIR', 'ENAMETOOLONG'])

async function readIfFile(filePath: string): Promise<Buffer | null> {
  try {
    return (await stat(filePath)).isFile() ? await readFile(filePath) : null
  } catch (error) {
    if (NO_FILE_CODES.has((error as NodeJS.ErrnoException).code)) return null
    throw error
  }
}

function send(req: IncomingMessage, res: ServerResponse, filePath: string, body: Buffer, urlPath: string): void {
  applySecurityHeaders(res)
  res.writeHead(200, {
    'Content-Type': CONTENT_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream',
    'Content-Length': body.length,
    'Cache-Control': urlPath.startsWith('/assets/') ? IMMUTABLE : 'no-cache',
  })
  res.end(req.method === 'HEAD' ? undefined : body)
}

export function createStaticHandler(
  rootDir: string,
): (req: IncomingMessage, res: ServerResponse) => Promise<boolean> {
  const root = path.resolve(rootDir)

  return async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return false
    const pathname = decodePathname(req.url ?? '/')
    if (pathname === null) return false
    const urlPath = pathname === '/' ? '/index.html' : pathname
    const filePath = resolveInside(root, urlPath)
    if (filePath === null) return false

    const body = await readIfFile(filePath)
    if (body) {
      send(req, res, filePath, body, urlPath)
      return true
    }
    if (path.extname(urlPath) !== '') return false
    const indexPath = path.join(root, 'index.html')
    const index = await readIfFile(indexPath)
    if (!index) return false
    send(req, res, indexPath, index, '/index.html')
    return true
  }
}
