import { RadioTower } from 'lucide-react'
import { WatchAlertList } from '../alerts/WatchAlertList.tsx'
import { formatPercent } from '../format.ts'
import type { BreachScenario } from '../types.ts'
import { useNamibPulse } from '../useNamibPulse.ts'
import { ALERT_THRESHOLDS, energyTone, hydrationTone, namibClock } from '../vitals.ts'
import pulse from '../pulse.module.css'
import { MetricIcon } from './IllustratedIcons.tsx'
import { LifeAlerts } from './LifeAlerts.tsx'
import { PulseShell } from './PulseShell.tsx'
import { TripStatsCard } from './TripStatsCard.tsx'
import { WatchFace } from './WatchFace.tsx'
import styles from './watch.module.css'

interface WatchTwinViewProps {
  readonly onNavigate: (path: string) => void
}

interface Scenario {
  readonly id: BreachScenario
  readonly label: string
  readonly threshold: string
  readonly icon: 'heart' | 'drop' | 'bolt' | 'watch'
}

/** Breach of the main « Simuler un dépassement » button: the racing pulse, the most telling one for Star Command. */
const MAIN_BREACH: BreachScenario = 'stress'

const SCENARIOS: readonly Scenario[] = [
  { id: 'stress', label: 'Pouls qui s’emballe', threshold: `au-dessus de ${ALERT_THRESHOLDS.bpm} BPM`, icon: 'heart' },
  { id: 'thirst', label: 'Gourde vide', threshold: `eau sous ${ALERT_THRESHOLDS.hydrationPct} %`, icon: 'drop' },
  { id: 'hunger', label: 'Coup de fatigue', threshold: `énergie sous ${ALERT_THRESHOLDS.energyPct} %`, icon: 'bolt' },
  { id: 'immobility', label: 'Plus de mouvement', threshold: '15 s sans bouger', icon: 'watch' },
]

/** Digital twin of the NamibPulse X1 (Montre, in the shared cockpit shell): the watch face, one-tap breach simulations, the alerts sent to Star Command and the wrist log. */
export function WatchTwinView({ onNavigate }: WatchTwinViewProps) {
  const { state, actions } = useNamibPulse()
  const { watch, activeAlert } = state

  return (
    <PulseShell current="montre">
      <div className={pulse.page}>
        <div className={styles.screen}>
          <header className={styles.header}>
            <h1 className={styles.title}>NamibPulse X1</h1>
            <p className={styles.subtitle}>Au poignet de Léa, jour {state.dayNumber}</p>
          </header>

          <WatchFace watch={watch} heading={state.headingLabel} />

          {activeAlert && !state.envHazard && (
            <p className={styles.alert} role="alert">
              <strong>{activeAlert.title}</strong> {activeAlert.instruction}
            </p>
          )}

          <dl className={styles.legend}>
            <div data-kind="water"><dt>Eau</dt><dd data-tone={hydrationTone(watch.hydrationPct)}>{formatPercent(watch.hydrationPct)}</dd></div>
            <div data-kind="energy"><dt>Énergie</dt><dd data-tone={energyTone(watch.energyPct)}>{formatPercent(watch.energyPct)}</dd></div>
            <div><dt>Vigilance</dt><dd>{formatPercent(watch.vigilancePct)}</dd></div>
          </dl>

          <section className={styles.panel} aria-labelledby="watch-tests">
            <h2 id="watch-tests" className={styles.panelTitle}>Simuler un dépassement</h2>
            <p className={styles.hint}>Un appui suffit : la montre réagit comme sur le terrain et prévient le QG. Le bouton principal fait s’emballer le pouls, les scénarios testent chaque seuil.</p>
            <button type="button" className={`${pulse.btn} ${pulse.btnDanger}`} onClick={() => actions.breach(MAIN_BREACH)}>
              Simuler un dépassement
            </button>
            <div className={styles.scenarios}>
              {SCENARIOS.map((scenario) => (
                <button key={scenario.id} type="button" className={styles.scenario} onClick={() => actions.breach(scenario.id)}>
                  <MetricIcon kind={scenario.icon} />
                  <span className={styles.scenarioLabel}>{scenario.label}</span>
                  <span className={styles.scenarioThreshold}>{scenario.threshold}</span>
                </button>
              ))}
            </div>
          </section>

          <section className={styles.panel} aria-labelledby="watch-alerts">
            <h2 id="watch-alerts" className={styles.panelTitle}>Alertes transmises au QG</h2>
            <WatchAlertList announce="Alerte transmise au QG" empty="Aucune alerte transmise pour l’instant." />
            <button type="button" className={pulse.btn} onClick={() => onNavigate('/hq')}>
              <RadioTower size={20} aria-hidden="true" />
              Suivre ces alertes au QG
            </button>
          </section>

          <section className={styles.panel} aria-labelledby="watch-log">
            <h2 id="watch-log" className={styles.panelTitle}>Journal de la montre</h2>
            <ol className={styles.log}>
              {state.events.slice(0, 6).map((event) => (
                <li key={event.id} className={styles.logItem} data-severity={event.severity}>
                  <time dateTime={event.timestamp} className={styles.logTime}>{namibClock(event.timestamp)}</time>
                  <span>{event.message}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <LifeAlerts state={state} onConfirmAlive={actions.confirmAlive} onAckHazard={actions.ackHazard} />
        <TripStatsCard state={state} />
      </div>
    </PulseShell>
  )
}
