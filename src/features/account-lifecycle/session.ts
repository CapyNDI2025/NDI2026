import { SESSION_KEY } from './config.ts'

/** Session de démonstration, propre à un onglet (`sessionStorage`). */
export interface DemoSession {
  readonly userId: string
}

/** Lit la session. Stockage illisible, JSON invalide ou `userId` absent/vide → `null`. */
export function readSession(storage: Pick<Storage, 'getItem'>): DemoSession | null {
  const raw = attemptRead(() => storage.getItem(SESSION_KEY))
  if (raw === null) {
    return null
  }
  return parseSession(raw)
}

const sessionListeners = new Set<() => void>()

/**
 * Prévient l'onglet courant de chaque écriture de session : l'événement `storage` ne se déclenche que dans
 * les autres documents, jamais dans celui qui écrit. Retourne la fonction de désabonnement.
 */
export function subscribeSession(listener: () => void): () => void {
  sessionListeners.add(listener)
  return () => {
    sessionListeners.delete(listener)
  }
}

/** Écrit la session, ou la supprime si `session` vaut `null`, puis prévient l'onglet. Une erreur de stockage est ignorée. */
export function writeSession(
  storage: Pick<Storage, 'setItem' | 'removeItem'>,
  session: DemoSession | null,
): void {
  attemptWrite(() => {
    if (session === null) storage.removeItem(SESSION_KEY)
    else storage.setItem(SESSION_KEY, JSON.stringify({ userId: session.userId }))
  })
  sessionListeners.forEach((listener) => listener())
}

function parseSession(raw: string): DemoSession | null {
  const parsed = attemptParse(raw)
  if (!isRecord(parsed) || typeof parsed.userId !== 'string' || parsed.userId.trim() === '') {
    return null
  }
  return { userId: parsed.userId }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function attemptParse(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function attemptRead(read: () => string | null): string | null {
  try {
    return read()
  } catch {
    return null
  }
}

/** Renvoie `false` si le stockage a refusé l'écriture (quota, accès bloqué) : la démo continue sans persistance. */
export function attemptWrite(write: () => void): boolean {
  try {
    write()
    return true
  } catch {
    return false
  }
}
