import { useCurrentAccount } from '../account-lifecycle/identity/useCurrentAccount.ts'
import { toCockpitVisitor } from '../account-lifecycle/identity/visitor.ts'
import { CockpitHome } from './CockpitHome.tsx'

interface CockpitRouteProps {
  readonly onNavigate: (path: string) => void
}

/** Route `/` : l'accueil du cockpit pour le compte connecté dans l'onglet. Hors connexion ou en chargement, l'accueil visiteur, jamais d'écran blanc. */
export function CockpitRoute({ onNavigate }: CockpitRouteProps) {
  const { account } = useCurrentAccount()
  return <CockpitHome visitor={account === null ? null : toCockpitVisitor(account)} onNavigate={onNavigate} />
}
