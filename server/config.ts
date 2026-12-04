import { TICK_INTERVAL_MS } from '../src/features/account-lifecycle/config.ts'

/** Configuration du serveur, validée à partir de l'environnement fourni. */
export interface ServerConfig {
  readonly port: number
  readonly host: string
  readonly databasePath: string
  readonly distDir: string
  readonly tickIntervalMs: number
  /** Commit de l'image en cours d'exécution (`APP_REVISION`), `dev` hors déploiement. */
  readonly revision: string
  /** Serveur derrière un reverse proxy de confiance (`TRUST_PROXY`) : lit `X-Forwarded-For`. */
  readonly trustProxy: boolean
}

/** Valeurs brutes des variables d'environnement (`undefined` si absente). */
export type EnvironmentVariables = Readonly<Record<string, string | undefined>>

interface IntegerRule {
  readonly min: number
  readonly max: number
}

/** Plus grand délai acceptable par `setTimeout` / `setInterval` (au-delà, il se déclenche immédiatement). */
const MAX_TIMER_MS = 2_147_483_647

function invalid(name: string, raw: string, expected: string): Error {
  return new Error(`Invalid configuration: ${name} must be ${expected} (received "${raw}")`)
}

function readInteger(
  env: EnvironmentVariables,
  name: string,
  fallback: number,
  rule: IntegerRule,
): number {
  const raw = env[name]
  if (raw === undefined) return fallback
  const value = /^[0-9]+$/.test(raw) ? Number(raw) : Number.NaN
  if (!(value >= rule.min && value <= rule.max)) {
    throw invalid(name, raw, `an integer from ${rule.min} to ${rule.max}`)
  }
  return value
}

function readText(env: EnvironmentVariables, name: string, fallback: string): string {
  const raw = env[name]
  if (raw === undefined) return fallback
  const value = raw.trim()
  if (value === '') throw invalid(name, raw, 'a non-empty value')
  return value
}

function readBoolean(env: EnvironmentVariables, name: string): boolean {
  const raw = env[name]
  if (raw === undefined) return false
  if (raw !== '1' && raw !== 'true') throw invalid(name, raw, '1 or true when set')
  return true
}

/**
 * Lit la configuration à partir d'un environnement passé en paramètre (fonction pure :
 * `process.env` n'est jamais lu ici). Une valeur absente prend la valeur par défaut ;
 * une valeur invalide lève une erreur qui cite la variable fautive.
 */
export function readConfig(env: EnvironmentVariables): ServerConfig {
  return {
    port: readInteger(env, 'PORT', 8080, { min: 0, max: 65535 }),
    host: readText(env, 'HOST', '0.0.0.0'),
    databasePath: readText(env, 'DATABASE_PATH', 'data/ndi2026.sqlite'),
    distDir: readText(env, 'DIST_DIR', 'dist'),
    tickIntervalMs: readInteger(env, 'TICK_INTERVAL_MS', TICK_INTERVAL_MS, { min: 1000, max: MAX_TIMER_MS }),
    revision: readText(env, 'APP_REVISION', 'dev'),
    trustProxy: readBoolean(env, 'TRUST_PROXY'),
  }
}
