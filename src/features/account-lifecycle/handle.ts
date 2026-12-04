import type { Account, AccessRequest } from './types.ts'

/**
 * Demande d'un perso créé en curl (`POST /nouveau`). Le champ `origin` reste dans l'état enregistré
 * et diffusé (le schéma ne contrôle que les champs du contrat) : le site sait d'où vient le compte.
 */
export type TerminalRequest = AccessRequest & { readonly origin: 'terminal' }

export function terminalRequest(request: AccessRequest): TerminalRequest {
  return { ...request, origin: 'terminal' }
}

function fromTerminal(request: AccessRequest): boolean {
  return 'origin' in request && request.origin === 'terminal'
}

/** Identifiant affiché d'un compte, le même sur le site et au terminal : son login une fois validé, sinon l'e-mail de la demande. */
export function accountHandle(account: Account): string {
  return account.login ?? account.request.email
}

/** L'identifiant, suivi de la mention discrète « créé depuis le terminal » pour un perso créé en curl. */
export function handleLabel(account: Account): string {
  const handle = accountHandle(account)
  return fromTerminal(account.request) ? `${handle} · créé depuis le terminal` : handle
}
