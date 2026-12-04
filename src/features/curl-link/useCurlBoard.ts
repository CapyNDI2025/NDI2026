import { useEffect, useState } from 'react'
import { fetchBoard, type BoardRow } from './board.ts'

/** Rafraîchissement du classement : assez vif pour voir un `curl -d` arriver, assez lent pour le serveur. */
export const BOARD_REFRESH_MS = 4000

export type BoardStatus =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly rows: readonly BoardRow[] }
  /** Serveur sans classement (site statique) : on n'insiste pas. */
  | { readonly kind: 'unavailable' }
  /** Réseau coupé : on réessaie au prochain tour. */
  | { readonly kind: 'offline' }

/** Classement des aventuriers du terminal, relu toutes les `refreshMs` tant que le serveur le sert. */
export function useCurlBoard(fetchFn: typeof fetch, refreshMs: number = BOARD_REFRESH_MS): BoardStatus {
  const [status, setStatus] = useState<BoardStatus>({ kind: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    const load = async (): Promise<void> => {
      try {
        const rows = await fetchBoard(fetchFn, controller.signal)
        if (rows === null) {
          setStatus({ kind: 'unavailable' })
          return
        }
        setStatus({ kind: 'ready', rows })
      } catch {
        if (controller.signal.aborted) return
        setStatus({ kind: 'offline' })
      }
      timer = setTimeout(() => void load(), refreshMs)
    }
    void load()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [fetchFn, refreshMs])

  return status
}
