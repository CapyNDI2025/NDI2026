import type { Milestone } from '../closure-timeline.ts'
import styles from './RetentionTimeline.module.css'

interface RetentionTimelineProps {
  readonly milestones: readonly Milestone[]
}

/** Frise RGPD du départ : jalons datés dans l'ordre, la conservation après la fermeture est hachurée. */
export function RetentionTimeline({ milestones }: RetentionTimelineProps) {
  return (
    <div className={styles.timeline}>
      <ol className={styles.list} aria-label="Calendrier du départ">
        {milestones.map((milestone) => (
          <li key={milestone.id} className={styles.item} data-milestone={milestone.id} data-done={milestone.done}>
            <span className={styles.dot} aria-hidden="true" />
            <span key={milestone.text} className={styles.text}>
              {milestone.text}
            </span>
          </li>
        ))}
      </ol>
      <p className={styles.legend} aria-hidden="true">
        <span className={styles.swatch} />
        Données conservées
      </p>
    </div>
  )
}
