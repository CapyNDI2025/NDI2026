import { useEffect, useRef, useState } from 'react'
import type { LifecycleClient } from './client.ts'

/** Client connecté, `'failed'` si la connexion a échoué, `null` tant qu'elle est en cours ou pas encore demandée. */
export type Connection = LifecycleClient | 'failed' | null

/**
 * Appelle `connect` une seule fois par composant, dès que `enabled` : la ref garde l'unique appel au remontage
 * de StrictMode, et une connexion réglée après le démontage est ignorée.
 */
export function useConnection(connect: () => Promise<LifecycleClient>, enabled = true): Connection {
  const pending = useRef<Promise<LifecycleClient> | null>(null)
  const [connection, setConnection] = useState<Connection>(null)
  useEffect(() => {
    if (!enabled) return
    let active = true
    const settle = (next: Connection) => {
      if (active) setConnection(next)
    }
    pending.current ??= connect()
    pending.current.then(settle, () => settle('failed'))
    return () => {
      active = false
    }
  }, [connect, enabled])
  return connection
}
