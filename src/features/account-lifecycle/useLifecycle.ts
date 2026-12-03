/** Hook du cycle de vie : charge l'état, suit le temps réel et traduit les erreurs en français. */
import { useCallback, useEffect, useState } from 'react'
import { ClientError } from './client.ts'
import type { LifecycleClient, LifecycleSnapshot } from './client.ts'

export interface LifecycleView {
  readonly snapshot: LifecycleSnapshot | null
  readonly error: string | null
  readonly busy: boolean
  readonly perform: (action: () => Promise<unknown>) => Promise<boolean>
  readonly clearError: () => void
}

const GENERIC_MESSAGE = 'Une erreur inattendue est survenue. Réessayez dans un instant.'

const MESSAGES: ReadonlyMap<string, string> = new Map([
  ['forbidden', "Vous n'avez pas le droit d'effectuer cette action."],
  ['not_found', 'Ce compte est introuvable.'],
  ['invalid_transition', "Cette action n'est pas possible dans l'état actuel du dossier."],
  ['missing_reason', 'Un motif est obligatoire pour cette action.'],
  ['closure_too_soon', 'La fermeture doit être programmée au moins 3 jours à l’avance.'],
  ['invalid_request', 'Les informations envoyées sont invalides. Vérifiez le formulaire.'],
  ['unknown_user', 'Session inconnue : reconnectez-vous pour continuer.'],
  ['rate_limited', 'Trop de requêtes en peu de temps. Patientez quelques secondes.'],
  ['http_error', 'Le serveur a répondu par une erreur. Réessayez dans un instant.'],
  ['network_error', "Connexion au serveur impossible : vérifiez votre réseau, l'application réessaie automatiquement."],
  ['invalid_response', 'Le serveur a renvoyé une réponse inattendue.'],
])

export function errorMessage(error: unknown): string {
  if (!(error instanceof ClientError)) return GENERIC_MESSAGE
  return MESSAGES.get(error.code) ?? GENERIC_MESSAGE
}

/** Erreur affichée et son origine : seule celle du chargement initial s'efface quand un snapshot arrive. */
interface ViewError {
  readonly origin: 'load' | 'action'
  readonly message: string
}

const dropLoadError = (current: ViewError | null): ViewError | null => (current?.origin === 'load' ? null : current)

export function useLifecycle(client: LifecycleClient): LifecycleView {
  const [snapshot, setSnapshot] = useState<LifecycleSnapshot | null>(null)
  const [error, setError] = useState<ViewError | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    client
      .load()
      .then((loaded) => {
        if (!cancelled) setSnapshot(loaded)
      })
      .catch((failure: unknown) => {
        if (!cancelled) setError({ origin: 'load', message: errorMessage(failure) })
      })
    const unsubscribe = client.subscribe((next) => {
      if (cancelled) return
      setSnapshot(next)
      setError(dropLoadError)
    })
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [client])

  const perform = useCallback(async (action: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true)
    setError(null)
    try {
      await action()
      return true
    } catch (failure) {
      setError({ origin: 'action', message: errorMessage(failure) })
      return false
    } finally {
      setBusy(false)
    }
  }, [])

  const clearError = useCallback(() => setError(null), [])

  return { snapshot, error: error?.message ?? null, busy, perform, clearError }
}
