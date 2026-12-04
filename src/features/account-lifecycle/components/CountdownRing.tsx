import type { ReactNode } from 'react'
import type { Urgency } from '../closure-timeline.ts'
import styles from './CountdownRing.module.css'

interface CountdownRingProps {
  /** Part du délai restant, de 0 (échéance) à 1 (délai entier). */
  readonly fraction: number
  readonly urgency: Urgency
  /** Texte du compte à rebours, seule source pour les lecteurs d'écran. */
  readonly children: ReactNode
}

/** Anneau décoratif qui se vide jusqu'à l'échéance, autour du compte à rebours. */
export function CountdownRing({ fraction, urgency, children }: CountdownRingProps) {
  return (
    <div className={styles.ring} data-urgency={urgency}>
      <svg className={styles.svg} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <circle className={styles.track} cx="50" cy="50" r="44" pathLength={1} />
        <circle className={styles.arc} cx="50" cy="50" r="44" pathLength={1} style={{ strokeDashoffset: 1 - fraction }} />
      </svg>
      <div className={styles.center}>{children}</div>
    </div>
  )
}
