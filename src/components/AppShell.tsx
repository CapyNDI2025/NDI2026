import { Compass } from 'lucide-react'
import type { ReactNode } from 'react'
import styles from './AppShell.module.css'
import { ShellNav, type ShellPage } from './ShellNav.tsx'

interface AppShellProps {
  readonly children: ReactNode
  /** `immersive` : la vue occupe toute la largeur et toute la hauteur entre le bandeau et le pied (parcours, montre, QG). */
  readonly layout?: 'page' | 'immersive'
  readonly headerActions?: ReactNode
  readonly current?: ShellPage
}

export function AppShell({ children, headerActions, current, layout = 'page' }: AppShellProps) {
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
          {headerActions ? <div className={styles.actions}>{headerActions}</div> : null}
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
