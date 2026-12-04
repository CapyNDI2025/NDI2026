import { RadioTower } from 'lucide-react'
import { WatchAlertList } from '../alerts/WatchAlertList.tsx'
import { formatPercent } from '../format.ts'
import type { BreachScenario } from '../types.ts'
import { useSoundPreference } from '../../account-lifecycle/feedback/soundPreference.ts'
import { useNamibPulse } from '../useNamibPulse.ts'
import { ALERT_THRESHOLDS, energyTone, hydrationTone, namibClock } from '../vitals.ts'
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

/** Digital twin of the NamibPulse X1 (Montre, in the shared cockpit shell): the watch face and its identity card, one-tap breach simulations, the alerts sent to Star Command and the wrist log. */
export function WatchTwinView({ onNavigate }: WatchTwinViewProps) {
  // Alertes sonores et vibrations suivent le bouton « Sons » du bandeau commun.
  const { state, actions } = useNamibPulse({ audible: useSoundPreference().enabled })
  const { watch, activeAlert } = state

  return (
    <PulseShell current="montre">
      <div className={styles.page}>
        <header className={styles.intro}>
          <p className={styles.kicker}>Cockpit numérique portable — Ctrl+Alt+Lab</p>
          <h1 className={styles.title}>NamibPulse X1</h1>
          <p className={styles.lead}>Au poignet de Léa, jour {state.dayNumber} dans le Namib. Ce jumeau reçoit les mêmes mesures que la montre : franchis un seuil, le cadran réagit et l’alerte part au QG.</p>
        </header>

        <div className={styles.layout}>
          <section className={styles.stage} aria-label="Cadran de la montre">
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
          </section>

          <div className={`${styles.column} ${styles.controls}`}>
            <section className={`${styles.panel} ${styles.console}`} aria-labelledby="watch-tests">
              <h2 id="watch-tests" className={styles.panelTitle}>Simuler un dépassement</h2>
              <p className={styles.hint}>{`Le bouton pousse le pouls au-dessus de ${ALERT_THRESHOLDS.bpm} BPM. Les quatre scénarios testent chacun un capteur.`}</p>
              <button type="button" className={styles.primary} onClick={() => actions.breach(MAIN_BREACH)}>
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
              <button type="button" className={styles.secondary} onClick={() => onNavigate('/hq')}>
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

          <div className={`${styles.column} ${styles.details}`}>
            <TripStatsCard state={state} />

            <section className={styles.panel} aria-labelledby="watch-id">
              <h2 id="watch-id" className={styles.panelTitle}>Fiche de la montre</h2>
              <dl className={styles.facts}>
                <div><dt>Ce qu’elle mesure</dt><dd>Le pouls, l’eau bue, l’énergie et la vigilance de Léa, ainsi que la température de l’air, en continu.</dd></div>
                <div><dt>Où on la porte</dt><dd>Au poignet de Léa, pendant tout le raid dans le désert du Namib.</dd></div>
                <div><dt>À quoi elle sert</dt><dd>Dès qu’un seuil est franchi, elle prévient le QG sans intervention humaine, même si Léa ne peut plus répondre.</dd></div>
              </dl>
            </section>
          </div>
        </div>
        <LifeAlerts state={state} onConfirmAlive={actions.confirmAlive} onAckHazard={actions.ackHazard} />
      </div>
    </PulseShell>
  )
}
