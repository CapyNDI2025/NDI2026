/** Ce que l'arrêt propre utilise du processus : l'abonnement aux signaux et la sortie. */
export interface ShutdownTarget {
  readonly on: (signal: NodeJS.Signals, listener: () => void) => unknown
  readonly exit: (code: number) => void
}

/** `docker stop` et Watchtower envoient SIGTERM ; Ctrl+C envoie SIGINT. */
const SIGNALS: readonly NodeJS.Signals[] = ['SIGTERM', 'SIGINT']

/**
 * Au premier signal : `close()` (échéances, flux temps réel, serveur HTTP puis base), puis sortie avec
 * le code 0, ou 1 si la fermeture échoue. Les signaux reçus pendant l'arrêt sont ignorés.
 */
export function installShutdown(target: ShutdownTarget, close: () => Promise<void>): void {
  let stopping = false
  const stop = (signal: NodeJS.Signals): void => {
    if (stopping) return
    stopping = true
    console.warn(`[server] ${signal} reçu, arrêt propre en cours`)
    close().then(
      () => target.exit(0),
      (error: unknown) => {
        console.error('[server] échec de l’arrêt propre', error)
        target.exit(1)
      },
    )
  }
  for (const signal of SIGNALS) target.on(signal, () => stop(signal))
}
