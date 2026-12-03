import { SlideToConfirm } from '../../namib-flow/components/SlideToConfirm.tsx'
import type { NamibPulseState } from '../types.ts'
import styles from '../pulse.module.css'

interface LifeAlertsProps {
  readonly state: NamibPulseState
  readonly onConfirmAlive: () => void
  readonly onAckHazard: () => void
}

/** Vital overlays (dead man switch, environmental hazard) shown above every NamibPulse screen. */
export function LifeAlerts({ state, onConfirmAlive, onAckHazard }: LifeAlertsProps) {
  if (state.deadMan.active) {
    return (
      <div className={styles.overlay} role="alertdialog" aria-modal="true" aria-label="Télé-assistance vie">
        <div className={styles.card}>
          <h2 className={styles.title}>Tout va bien ?</h2>
          <p className={styles.muted}>Immobilité détectée par NamibPulse X1</p>
          <strong className={styles.bigBpm}>{state.deadMan.secondsRemaining} s</strong>
          {state.deadMan.sosDispatched && (
            <span className={`${styles.hudPill} ${styles.hudDanger}`}>SOS transmis au QG ({state.gpsCoords})</span>
          )}
        </div>
        <SlideToConfirm label="Tout va bien ? Glissez pour confirmer" confirmedLabel="Confirmé" tone="danger" onConfirm={onConfirmAlive} />
      </div>
    )
  }

  if (state.envHazard && state.activeAlert) {
    return (
      <div className={styles.overlay} role="alertdialog" aria-modal="true" aria-label={state.activeAlert.title}>
        <div className={`${styles.card} ${styles.tileAlert}`}>
          <h2 className={styles.title}>{state.activeAlert.title}</h2>
          <p>{state.activeAlert.instruction}</p>
        </div>
        <button type="button" className={`${styles.btn} ${styles.btnDanger}`} onClick={onAckHazard}>
          CONFIRMER MISE EN SÉCURITÉ
        </button>
      </div>
    )
  }

  return null
}
