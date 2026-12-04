import { CrossLink } from '../../../components/CrossLink.tsx'
import { PARTNER_WATCH, articleHref } from '../../decathlon/gearLink.ts'
import { tripSummary } from '../progress.ts'
import type { NamibPulseState } from '../types.ts'
import styles from './trip-stats.module.css'

interface TripStatsCardProps {
  readonly state: NamibPulseState
}

/** « Ton voyage aujourd’hui » on /montre: Léa's journey read from the same state as /voyage, with the ways back to the path and to the partner watch. */
export function TripStatsCard({ state }: TripStatsCardProps) {
  const trip = tripSummary(state)

  return (
    <section className={styles.card} aria-labelledby="trip-today">
      <h2 id="trip-today" className={styles.title}>Ton voyage aujourd’hui</h2>
      <dl className={styles.stats}>
        <div className={styles.stat}><dt>Jour</dt><dd>{trip.day}</dd></div>
        <div className={styles.stat}><dt>Distance</dt><dd>{trip.distance}</dd></div>
        <div className={styles.stat}><dt>Étapes validées</dt><dd>{trip.stepsDone} sur {trip.stepsTotal}</dd></div>
        <div className={styles.stat}><dt>Poids du sac</dt><dd>{trip.packLoad}</dd></div>
        <div className={styles.stat}><dt>Prochaine étape</dt><dd>{trip.nextStep}</dd></div>
      </dl>
      <div className={styles.actions}>
        <CrossLink href="/voyage" variant="primary">Reprendre le parcours</CrossLink>
        <CrossLink href={articleHref(PARTNER_WATCH)}>Voir la fiche équipement partenaire</CrossLink>
      </div>
    </section>
  )
}
