import styles from './ShellNav.module.css'

export type ShellPage = 'cockpit' | 'acces' | 'equipement' | 'log'

interface ShellNavProps {
  readonly current: ShellPage
}

const LINKS: readonly { readonly page: ShellPage; readonly href: string; readonly label: string }[] = [
  { page: 'cockpit', href: '/', label: 'Cockpit' },
  { page: 'acces', href: '/acces', label: 'Accès expédition' },
  { page: 'equipement', href: '/decathlon', label: 'Équipement' },
  { page: 'log', href: '/log', label: 'Journal' },
]

export function ShellNav({ current }: ShellNavProps) {
  return (
    <nav className={styles.nav} aria-label="Navigation principale">
      <ul className={styles.list}>
        {LINKS.map((link) => (
          <li key={link.page}>
            <a className={styles.link} href={link.href} aria-current={link.page === current ? 'page' : undefined}>
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
