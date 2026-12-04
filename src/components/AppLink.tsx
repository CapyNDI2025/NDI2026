import type { MouseEvent, ReactNode } from 'react'

interface AppLinkProps {
  readonly href: string
  readonly className?: string
  readonly children: ReactNode
  /** Navigation interne de l'application ; sans elle, le lien reste un lien ordinaire. */
  readonly onNavigate?: (path: string) => void
  readonly 'aria-current'?: 'page'
}

/** Clic gauche sans touche de modification : nouvel onglet, nouvelle fenêtre… restent au navigateur. */
const isPlainClick = (event: MouseEvent): boolean =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey

/** Vrai lien `<a href>` : un clic simple reste dans l'application ; Ctrl, Cmd, Maj, Alt ou le clic du milieu ouvrent comme d'habitude. */
export function AppLink({ href, className, children, onNavigate, 'aria-current': ariaCurrent }: AppLinkProps) {
  const follow = (event: MouseEvent<HTMLAnchorElement>): void => {
    if (onNavigate === undefined || !isPlainClick(event)) return
    event.preventDefault()
    onNavigate(href)
  }
  return (
    <a className={className} href={href} aria-current={ariaCurrent} onClick={follow}>
      {children}
    </a>
  )
}
