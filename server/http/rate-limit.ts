import type { IncomingMessage } from 'node:http'

export interface RateLimiter {
  /** Consomme un jeton pour `key` à l'instant `now` (ms). Renvoie false si la clé est limitée. */
  readonly allow: (key: string, now: number) => boolean
}

export interface RateLimiterOptions {
  /** Nombre maximal de jetons (rafale autorisée). */
  readonly capacity: number
  /** Jetons rendus par seconde. */
  readonly refillPerSecond: number
  /** Nombre maximal de clés suivies avant éviction des plus anciennes. */
  readonly maxKeys?: number
}

interface Bucket {
  readonly tokens: number
  readonly updatedAt: number
}

const DEFAULT_MAX_KEYS = 10_000

function assertOptions(capacity: number, refillPerSecond: number, maxKeys: number): void {
  if (!Number.isFinite(capacity) || capacity <= 0) {
    throw new RangeError('capacity doit être un nombre fini strictement positif')
  }
  if (!Number.isFinite(refillPerSecond) || refillPerSecond < 0) {
    throw new RangeError('refillPerSecond doit être un nombre fini positif ou nul')
  }
  if (!Number.isInteger(maxKeys) || maxKeys < 1) {
    throw new RangeError('maxKeys doit être un entier supérieur ou égal à 1')
  }
}

/** Recharge le seau jusqu'à `now`, sans jamais descendre sous 0 ni dépasser la capacité. */
function refill(bucket: Bucket, capacity: number, refillPerSecond: number, now: number): Bucket {
  const elapsedMs = Math.max(0, now - bucket.updatedAt)
  const tokens = Math.min(capacity, bucket.tokens + (elapsedMs / 1000) * refillPerSecond)
  return { tokens, updatedAt: Math.max(bucket.updatedAt, now) }
}

function evictOverflow(buckets: Map<string, Bucket>, maxKeys: number): void {
  const overflow = buckets.size - maxKeys
  if (overflow <= 0) {
    return
  }
  let removed = 0
  for (const oldest of buckets.keys()) {
    if (removed >= overflow) {
      break
    }
    buckets.delete(oldest)
    removed += 1
  }
}

/** Seau à jetons par clé. `now` est injecté : aucune lecture de l'horloge ici. */
export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  const { capacity, refillPerSecond, maxKeys = DEFAULT_MAX_KEYS } = options
  assertOptions(capacity, refillPerSecond, maxKeys)
  const buckets = new Map<string, Bucket>()

  return {
    allow(key, now) {
      const previous = buckets.get(key) ?? { tokens: capacity, updatedAt: now }
      const current = refill(previous, capacity, refillPerSecond, now)
      const allowed = current.tokens >= 1
      // Réinsertion : la clé devient la plus récente dans l'ordre d'insertion de la Map.
      buckets.delete(key)
      buckets.set(key, { tokens: allowed ? current.tokens - 1 : current.tokens, updatedAt: current.updatedAt })
      evictOverflow(buckets, maxKeys)
      return allowed
    },
  }
}

/** Dernière adresse de `X-Forwarded-For`, celle ajoutée par notre proxy (les précédentes sont falsifiables). */
function forwardedAddress(req: IncomingMessage): string {
  const header = String(req.headers['x-forwarded-for'] ?? '')
  return header.slice(header.lastIndexOf(',') + 1).trim()
}

/**
 * Clé de limitation. Avec `trustProxy`, l'adresse la plus à droite de `X-Forwarded-For` ;
 * sinon (ou si l'en-tête est absent ou vide) l'adresse distante du socket, ou `unknown`.
 */
export function clientKey(req: IncomingMessage, trustProxy = false): string {
  const forwarded = trustProxy ? forwardedAddress(req) : ''
  return forwarded || (req.socket.remoteAddress ?? 'unknown')
}
