import { attemptRead, attemptWrite } from '../session.ts'

const KEY_PREFIX = 'ndi2026.account-lifecycle.celebrated.'

/** `sessionStorage` de l'onglet, lu à chaque appel : un accès refusé par le navigateur lève dans `attempt*`, qui l'absorbe. */
export const tabStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
  getItem: (key) => window.sessionStorage.getItem(key),
  setItem: (key, value) => window.sessionStorage.setItem(key, value),
  removeItem: (key) => window.sessionStorage.removeItem(key),
}

/** Stockage illisible → `false` : mieux vaut une fête de trop qu'une activation jamais célébrée. */
export function hasCelebrated(storage: Pick<Storage, 'getItem'>, activation: string): boolean {
  return attemptRead(() => storage.getItem(KEY_PREFIX + activation)) !== null
}

/** Une écriture refusée (quota, accès bloqué) est ignorée. */
export function markCelebrated(storage: Pick<Storage, 'setItem'>, activation: string): void {
  attemptWrite(() => storage.setItem(KEY_PREFIX + activation, 'true'))
}
