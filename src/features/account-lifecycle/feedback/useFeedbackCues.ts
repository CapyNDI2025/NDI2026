import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { LifecycleClient, LifecycleSnapshot } from '../client.ts'
import { attemptRead, attemptWrite, readSession } from '../session.ts'
import { createAudioEngine, vibrate } from './audio.ts'
import type { AudioContextLike } from './audio.ts'
import { CUES, newCue, notificationIds } from './cues.ts'

export const SOUND_KEY = 'ndi2026.account-lifecycle.sound'

type TabStorage = Pick<Storage, 'getItem' | 'setItem'>

interface FeedbackCuesOptions {
  /** `null` tant que le client n'est pas connecté. */
  readonly client: LifecycleClient | null
  /** Stockage de l'onglet : préférence « Sons » et session de démonstration. */
  readonly storage: TabStorage
  readonly createContext?: () => AudioContextLike | null
}

export interface FeedbackCues {
  readonly enabled: boolean
  readonly toggle: () => void
}

const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Joue un signal quand une nouvelle notification de décision arrive pour l'utilisateur connecté.
 * La comparaison porte sur les ids déjà vus (cumulés) : le premier instantané et les changements
 * de compte ne déclenchent rien. Désactivé par défaut, mémorisé par onglet.
 */
export function useFeedbackCues({ client, storage, createContext }: FeedbackCuesOptions): FeedbackCues {
  const [enabled, setEnabled] = useState(() => attemptRead(() => storage.getItem(SOUND_KEY)) === 'true')
  const engine = useMemo(() => createAudioEngine(createContext), [createContext])
  const enabledRef = useRef(enabled)
  const seen = useRef<ReadonlySet<string> | null>(null)

  useEffect(() => {
    enabledRef.current = enabled
  }, [enabled])

  useEffect(() => {
    if (client === null) return
    const observe = ({ state }: LifecycleSnapshot) => {
      const kind = newCue(seen.current, state.notifications, readSession(storage)?.userId ?? null)
      seen.current = new Set([...(seen.current ?? []), ...notificationIds(state.notifications)])
      if (kind !== null && enabledRef.current) {
        engine.play(CUES[kind])
        vibrate(CUES[kind].vibration, prefersReducedMotion())
      }
    }
    let cancelled = false
    client.load().then(
      (loaded) => {
        if (!cancelled) observe(loaded)
      },
      () => undefined,
    )
    let unsubscribe = () => {}
    try {
      unsubscribe = client.subscribe((next) => {
        if (!cancelled) observe(next)
      })
    } catch (failure) {
      // Hors de la frontière d'erreur de la page : un flux défaillant ne doit pas faire tomber l'en-tête.
      console.warn('[sons] flux temps réel indisponible', failure)
    }
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [client, storage, engine])

  const toggle = useCallback(() => {
    const next = !enabled
    setEnabled(next)
    attemptWrite(() => storage.setItem(SOUND_KEY, String(next)))
    if (next) engine.unlock()
  }, [enabled, storage, engine])

  return { enabled, toggle }
}
