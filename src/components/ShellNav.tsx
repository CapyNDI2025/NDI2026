import { navigateTo } from '../lib/navigation.ts'
import { AppLink } from './AppLink.tsx'
import styles from './ShellNav.module.css'

export type ShellPage = 'cockpit' | 'voyage' | 'montre' | 'hq' | 'acces' | 'equipement' | 'log'

interface ShellNavProps {
  readonly current: ShellPage
}

const LINKS: readonly { readonly page: ShellPage; readonly href: string; readonly label: string }[] = [
  { page: 'cockpit', href: '/', label: 'Cockpit' },
  { page: 'voyage', href: '/voyage', label: 'Voyage' },
  { page: 'montre', href: '/montre', label: 'Montre' },
  { page: 'hq', href: '/hq', label: 'QG' },
  { page: 'acces', href: '/acces', label: 'Accès' },
  { page: 'equipement', href: '/decathlon', label: 'Équipement' },
  { page: 'log', href: '/log', label: 'Journal' },
]

/** Barre commune : chaque écran s'ouvre sans recharger la page, donc la session et le flux temps réel de l'onglet restent ouverts. */
export function ShellNav({ current }: ShellNavProps) {
  return (
    <nav className={styles.nav} aria-label="Navigation principale">
      <ul className={styles.list}>
        {LINKS.map((link) => (
          <li key={link.page}>
            <AppLink className={styles.link} href={link.href} onNavigate={navigateTo} aria-current={link.page === current ? 'page' : undefined}>
              {link.label}
            </AppLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
