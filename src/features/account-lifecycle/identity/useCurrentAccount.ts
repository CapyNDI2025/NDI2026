import { useSyncExternalStore } from 'react'
import { tabStorage } from '../celebration/memory.ts'
import type { LifecycleClient } from '../client.ts'
import { connectBrowserClient } from '../create-client.ts'
import { readSession, subscribeSession } from '../session.ts'
import { useConnection } from '../useConnection.ts'
import type { Connection } from '../useConnection.ts'
import { useLifecycle } from '../useLifecycle.ts'
import { findSignedInUser } from './visitor.ts'
import type { SignedInUser } from './visitor.ts'

export interface CurrentAccountOptions {
  /** Connexion déjà ouverte par la page, réutilisée telle quelle : aucun second client, aucun second flux. */
  readonly connection?: Connection
  /** Sans `connection`, le hook se connecte lui-même, et seulement si une session existe (`connectBrowserClient` par défaut). */
  readonly connect?: () => Promise<LifecycleClient>
  /** Stockage de la session, le `sessionStorage` de l'onglet par défaut. */
  readonly storage?: Pick<Storage, 'getItem'>
}

export interface CurrentAccount {
  /** Personne connectée dans l'onglet ; `null` si personne, si la session est inconnue ou si le QG est injoignable. */
  readonly account: SignedInUser | null
  /** Une session existe, mais son compte n'est pas encore chargé. */
  readonly loading: boolean
}

const SIGNED_OUT: CurrentAccount = { account: null, loading: false }

/**
 * Compte connecté dans l'onglet, tenu à jour en direct : il suit la connexion et la déconnexion faites dans cet
 * onglet (`subscribeSession`) et les décisions du QG reçues par le client (`useLifecycle`).
 */
export function useCurrentAccount({
  connection,
  connect = connectBrowserClient,
  storage = tabStorage,
}: CurrentAccountOptions = {}): CurrentAccount {
  const userId = useSyncExternalStore(subscribeSession, () => readSession(storage)?.userId ?? null)
  const own = useConnection(connect, connection === undefined && userId !== null)
  const current = connection === undefined ? own : connection
  const { snapshot, error } = useLifecycle(userId === null || current === 'failed' ? null : current)
  if (userId === null || current === 'failed') return SIGNED_OUT
  if (snapshot === null) return { account: null, loading: error === null }
  return { account: findSignedInUser(snapshot.state, userId), loading: false }
}
