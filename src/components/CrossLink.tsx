import type { ReactNode } from 'react'
import { navigateTo } from '../lib/navigation.ts'
import { AppLink } from './AppLink.tsx'
import styles from './CrossLink.module.css'

interface CrossLinkProps {
  readonly href: string
  readonly variant?: 'primary' | 'secondary'
  readonly children: ReactNode
}

/** Link from one challenge to another, styled as a cockpit button and followed without reloading the app. */
export function CrossLink({ href, variant = 'secondary', children }: CrossLinkProps) {
  return (
    <AppLink href={href} className={variant === 'primary' ? styles.primary : styles.secondary} onNavigate={navigateTo}>
      {children}
    </AppLink>
  )
}
