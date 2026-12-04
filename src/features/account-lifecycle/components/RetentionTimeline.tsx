import type { Milestone } from '../closure-timeline.ts'
import styles from './RetentionTimeline.module.css'

interface RetentionTimelineProps {
  readonly milestones: readonly Milestone[]
}

/** Frise RGPD du départ : jalons datés dans l'ordre, la conservation après la fermeture est hachurée. */
export function RetentionTimeline({ milestones }: RetentionTimelineProps) {
  return (
    <ol className={styles.list} aria-label="Calendrier du départ">
      {milestones.map(({ id, text, done }) => (
        <li key={id} className={styles.item} data-milestone={id} data-done={done}>
          <span className={styles.dot} aria-hidden="true" />
          {text}
        </li>
      ))}
    </ol>
  )
}
