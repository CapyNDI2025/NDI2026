import type { ReactNode } from 'react'
import { useCurrentAccount } from '../features/account-lifecycle/identity/useCurrentAccount.ts'
import { toCockpitVisitor } from '../features/account-lifecycle/identity/visitor.ts'
import shared from '../features/account-lifecycle/shared.module.css'
import cockpit from '../features/cockpit/CockpitHome.module.css'
import { AppShell } from './AppShell.tsx'
import type { ShellPage } from './ShellNav.tsx'

interface AdminOnlyProps {
  readonly current: ShellPage
  /** Titre de la carte affichée à qui n'est pas admin. */
  readonly title: string
  readonly children: ReactNode
}

/**
 * Écran réservé à l'administration du QG : le compte de l'onglet est lu sur le client partagé de l'en-tête.
 * Sinon, une carte dans la coque commune, avec un lien vers `/acces` ; pendant le chargement du compte, un statut, jamais d'écran blanc.
 */
export function AdminOnly({ current, title, children }: AdminOnlyProps) {
  const { account, loading } = useCurrentAccount()
  if (account !== null && toCockpitVisitor(account).kind === 'admin') return children
  return (
    <div className={cockpit.theme} data-theme="cockpit">
      <AppShell current={current}>
        <div className={cockpit.page}>
          {loading ? (
            <output className={shared.muted}>Vérification de votre accès…</output>
          ) : (
            <section className={shared.panel} aria-labelledby="admin-only-title">
              <p className={cockpit.heading}>Administration du QG</p>
              <h1 id="admin-only-title" className={cockpit.title}>{title}</h1>
              <p className={shared.muted}>Connectez-vous avec un compte administrateur du QG pour ouvrir cet écran.</p>
              <p>
                <a className={`${shared.button} ${shared.primary}`} href="/acces">Se connecter au QG</a>
              </p>
            </section>
          )}
        </div>
      </AppShell>
    </div>
  )
}
