import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { formatPercent } from '../format.ts'
import type { BreachScenario } from '../types.ts'
import { useNamibPulse } from '../useNamibPulse.ts'
import styles from '../pulse.module.css'
import { EcgWaveform } from './EcgWaveform.tsx'
import { MetricIcon } from './IllustratedIcons.tsx'
import { LifeAlerts } from './LifeAlerts.tsx'

interface WatchTwinViewProps {
  readonly onNavigate: (path: string) => void
}

const SCENARIOS: ReadonlyArray<{ readonly id: BreachScenario; readonly label: string }> = [
  { id: 'stress', label: 'Stress > 130 BPM' },
  { id: 'thirst', label: 'Soif < 30 %' },
  { id: 'hunger', label: 'Faim < 25 %' },
  { id: 'immobility', label: 'Immobilité 15 s' },
]

/** Real-time digital twin page (/montre) for the NamibPulse X1 rugged expedition smartwatch. */
export function WatchTwinView({ onNavigate }: WatchTwinViewProps) {
  const { state, actions } = useNamibPulse()
  const [scenario, setScenario] = useState<BreachScenario>('stress')
  const { watch } = state

  return (
    <main className={styles.page}>
      <div className={styles.sheetBody}>
        <div className={styles.sheetTop}>
          <button type="button" className={`${styles.btn} ${styles.fit}`} onClick={() => onNavigate('/')} aria-label="Retour au voyage">
            <ArrowLeft size={18} aria-hidden="true" />
            <span>Voyage</span>
          </button>
          <span className={`${styles.hudPill} ${styles.hudOk}`}>JUMEAU TEMPS RÉEL</span>
        </div>

        <section className={styles.card} aria-label="Identité NamibPulse X1">
          <div className={styles.sheetTop}>
            <h1 className={styles.title}>NamibPulse X1</h1>
            <MetricIcon kind="watch" />
          </div>
          <p className={styles.muted}>Poignet explorateur · Surveillance vitale 121 jours Namib</p>
        </section>

        <section className={styles.watchBezel} aria-label="Cadran NamibPulse X1">
          <div className={styles.watchScreen}>
            <div className={styles.sheetTop}>
              <span className={styles.bigBpm}>{watch.bpm} BPM</span>
              <span>{watch.ambientTempC} °C</span>
            </div>
            <EcgWaveform bpm={watch.bpm} />
            <div className={styles.gridTwo}>
              <span>Eau : {formatPercent(watch.hydrationPct)}</span>
              <span>Énergie : {formatPercent(watch.energyPct)}</span>
              <span>Vigilance : {formatPercent(watch.vigilancePct)}</span>
              <span>Cap : {state.headingLabel}</span>
            </div>
          </div>
        </section>

        <section className={styles.card} aria-label="Simuler un dépassement">
          <div className={styles.gridTwo}>
            {SCENARIOS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`${styles.tile} ${scenario === opt.id ? styles.tileDone : ''}`}
                aria-pressed={scenario === opt.id}
                onClick={() => setScenario(opt.id)}
              >
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
          <button type="button" className={`${styles.btn} ${styles.btnDanger}`} onClick={() => actions.breach(scenario)}>
            SIMULER UN DÉPASSEMENT
          </button>
        </section>

        <section className={styles.card} aria-label="Journal montre">
          <strong>Journal en direct</strong>
          {state.events.slice(0, 5).map((evt) => (
            <span key={evt.id} className={styles.muted}>{evt.message}</span>
          ))}
        </section>
      </div>
      <LifeAlerts state={state} onConfirmAlive={actions.confirmAlive} onAckHazard={actions.ackHazard} />
    </main>
  )
}
