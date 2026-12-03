import type { ReactNode } from 'react'
import styles from './ComfortScope.module.css'

interface ComfortScopeProps {
  readonly enabled: boolean
  readonly children: ReactNode
}

export function ComfortScope({ enabled, children }: ComfortScopeProps) {
  return <div className={enabled ? styles.comfort : undefined}>{children}</div>
}
