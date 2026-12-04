import { Compass } from 'lucide-react'
import type { ReactNode } from 'react'
import { CurrentIdentity } from '../features/account-lifecycle/identity/IdentityBadge.tsx'
import styles from './AppShell.module.css'
import { ErrorBoundary } from './ErrorBoundary.tsx'
import { ShellActions } from './ShellActions.tsx'
import { ShellNav, type ShellPage } from './ShellNav.tsx'

interface AppShellProps {
  readonly children: ReactNode
  /** `immersive` : la vue occupe toute la largeur et toute la hauteur entre le bandeau et le pied (parcours, montre, QG). */
  readonly layout?: 'page' | 'immersive'
  /** Actions propres à la page, posées avant les actions communes (raccourcis, sons). */
  readonly headerActions?: ReactNode
  readonly current?: ShellPage
  /** Qui est connecté. Par défaut, le compte de la session de l'onglet, qui ne se connecte au QG que si une session existe. */
  readonly identity?: ReactNode
}

export function AppShell({ children, headerActions, current, identity, layout = 'page' }: AppShellProps) {
  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#contenu">
        Aller au contenu
      </a>
      <header className={styles.header}>
        <div className={`${styles.inner} ${styles.headerInner}`}>
          <Compass className={styles.icon} size={24} aria-hidden="true" />
          <div className={styles.identity}>
            <p className={styles.name}>Cockpit d'expédition</p>
            <p className={styles.tagline}>Assistance numérique de l'explorateur en conditions extrêmes</p>
          </div>
          {current ? <ShellNav current={current} /> : null}
          <div className={styles.actions}>
            {headerActions}
            <ShellActions />
          </div>
          <div className={styles.who}>
            <ErrorBoundary label="Identité">{identity ?? <CurrentIdentity />}</ErrorBoundary>
          </div>
        </div>
      </header>
      <main id="contenu" tabIndex={-1} className={layout === 'page' ? `${styles.inner} ${styles.main}` : styles.immersive}>
        {children}
      </main>
      <footer className={styles.footer}>
        <div className={styles.inner}>Nuit de l'Info 2026 · Capybariste X Carre VIP</div>
      </footer>
    </div>
  )
}
