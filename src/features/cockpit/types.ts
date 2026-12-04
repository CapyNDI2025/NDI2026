/** Qui ouvre le cockpit : l'identité de la session de l'onglet, ou `null` hors connexion. */
export interface CockpitVisitor {
  readonly displayName: string
  readonly roleLabel: string
  readonly kind: 'member' | 'lead' | 'admin' | 'pending' | 'paused'
}
