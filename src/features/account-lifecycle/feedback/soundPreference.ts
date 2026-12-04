import { useCallback, useEffect, useState } from 'react'
import { attemptRead, attemptWrite } from '../session.ts'

export const SOUND_KEY = 'ndi2026.account-lifecycle.sound'

export type SoundStorage = Pick<Storage, 'getItem' | 'setItem'>

/** `sessionStorage` n'est lu qu'à l'appel : un accès refusé par le navigateur est absorbé par `attemptRead`/`attemptWrite`. */
const tabStorage: SoundStorage = {
  getItem: (key) => window.sessionStorage.getItem(key),
  setItem: (key, value) => window.sessionStorage.setItem(key, value),
}

/** Chaque bouton « Sons » et chaque écran sonore monté écoute la même bascule. */
const listeners = new Set<(enabled: boolean) => void>()

export interface SoundPreference {
  readonly enabled: boolean
  readonly toggle: () => void
}

/**
 * Préférence « Sons » unique pour tout l'onglet : désactivée par défaut, mémorisée dans le stockage de l'onglet
 * et diffusée à toutes les instances montées, même quand le stockage refuse l'écriture.
 */
export function useSoundPreference(storage: SoundStorage = tabStorage): SoundPreference {
  const [enabled, setEnabled] = useState(() => attemptRead(() => storage.getItem(SOUND_KEY)) === 'true')

  useEffect(() => {
    listeners.add(setEnabled)
    return () => {
      listeners.delete(setEnabled)
    }
  }, [])

  const toggle = useCallback(() => {
    const next = !enabled
    attemptWrite(() => storage.setItem(SOUND_KEY, String(next)))
    listeners.forEach((listener) => listener(next))
  }, [enabled, storage])

  return { enabled, toggle }
}
