import { useCallback, useState } from 'react'

export const COMFORT_STORAGE_KEY = 'ndi2026.comfort'

type ComfortStorage = Pick<Storage, 'getItem' | 'setItem'>

interface ComfortMode {
  readonly enabled: boolean
  readonly toggle: () => void
}

/** Exécute `action` ; un stockage qui lève (mode privé, quota, accès bloqué) donne `fallback`. */
function attempt<T>(action: () => T, fallback: T): T {
  try {
    return action()
  } catch (error) {
    console.warn('Stockage du mode fatigue indisponible, préférence non persistée.', error)
    return fallback
  }
}

/** `window.localStorage` si on peut y accéder : le simple accès peut lever une exception. */
function browserStorage(): ComfortStorage | undefined {
  return attempt<ComfortStorage | undefined>(() => window.localStorage, undefined)
}

function readPreference(storage: ComfortStorage | undefined): boolean {
  return storage !== undefined && attempt(() => storage.getItem(COMFORT_STORAGE_KEY) === 'true', false)
}

function writePreference(storage: ComfortStorage | undefined, enabled: boolean): void {
  if (storage !== undefined) {
    attempt(() => storage.setItem(COMFORT_STORAGE_KEY, String(enabled)), undefined)
  }
}

/** Mode « fatigue extrême » : la préférence est relue au montage et persistée à chaque bascule. */
export function useComfortMode(storage?: ComfortStorage): ComfortMode {
  const [enabled, setEnabled] = useState(() => readPreference(storage ?? browserStorage()))

  const toggle = useCallback(() => {
    const next = !enabled
    setEnabled(next)
    writePreference(storage ?? browserStorage(), next)
  }, [enabled, storage])

  return { enabled, toggle }
}
