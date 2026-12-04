import type { ReactNode } from 'react'
import styles from './ComfortScope.module.css'

interface ComfortScopeProps {
  readonly enabled: boolean
  /** Mise en page propre à la portée (un écran immersif qui remplit la coque, par exemple). */
  readonly className?: string
  readonly children: ReactNode
}

export function ComfortScope({ enabled, className, children }: ComfortScopeProps) {
  const classes = [className, enabled ? styles.comfort : undefined].filter(Boolean).join(' ')
  return <div className={classes || undefined}>{children}</div>
}
