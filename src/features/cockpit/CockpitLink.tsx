import type { MouseEvent, ReactNode } from 'react'

interface CockpitLinkProps {
  readonly href: string
  readonly className?: string
  readonly children: ReactNode
  readonly onNavigate: (path: string) => void
}

/** Vrai lien : un clic simple reste dans l'application ; Ctrl, Cmd, Maj, Alt ou le clic du milieu ouvrent comme d'habitude. */
export function CockpitLink({ href, className, children, onNavigate }: CockpitLinkProps) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>): void => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate(href)
  }
  return <a className={className} href={href} onClick={handleClick}>{children}</a>
}
