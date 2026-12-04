export type ShellPage = 'cockpit' | 'acces' | 'log'

interface ShellNavProps {
  readonly current: ShellPage
}

const LINKS: readonly { readonly page: ShellPage; readonly href: string; readonly label: string }[] = [
  { page: 'cockpit', href: '/', label: 'Cockpit' },
  { page: 'acces', href: '/acces', label: 'Accès expédition' },
  { page: 'log', href: '/log', label: 'Journal' },
]

export function ShellNav({ current }: ShellNavProps) {
  return (
    <nav aria-label="Navigation principale">
      <ul>
        {LINKS.map((link) => (
          <li key={link.page}>
            <a href={link.href} aria-current={link.page === current ? 'page' : undefined}>
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
