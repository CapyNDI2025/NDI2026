import type { ReactNode } from 'react'
import { ErrorBoundary } from '../../../components/ErrorBoundary.tsx'
import type { LifecycleClient } from '../../account-lifecycle/client.ts'
import { HqTeamRoster } from '../../account-lifecycle/components/HqTeamRoster.tsx'
import { HqWatchAlerts } from '../alerts/HqWatchAlerts.tsx'
import { JOURNEY_STEPS } from '../defaults.ts'
import { formatPercent } from '../format.ts'
import { tripSummary } from '../progress.ts'
import { useNamibPulse } from '../useNamibPulse.ts'
import { EcgWaveform } from './EcgWaveform.tsx'
import { MetricIcon } from './IllustratedIcons.tsx'
import { PulseShell } from './PulseShell.tsx'
import styles from './StarCommand.module.css'

interface StarCommandLiveViewProps {
  readonly onNavigate: (path: string) => void
  /** Client du cycle de vie pour la carte « L'équipe de l'expédition » (`connectBrowserClient` dans l'application) ; sans lui, la télémétrie seule. */
  readonly connect?: () => Promise<LifecycleClient>
  /** Placé après la carte équipe : la liaison satellite du terminal curl dans l'application. */
  readonly liaison?: ReactNode
}

/** Star Command live telemetry view (QG, in the shared cockpit shell) synced with NamibPulse X1, with the expedition team. */
export function StarCommandLiveView({ onNavigate, connect, liaison }: StarCommandLiveViewProps) {
  const { state } = useNamibPulse({ audible: false, simulating: false })
  const { watch, deadMan, activeAlert } = state
  const currentStep = JOURNEY_STEPS[state.unlockedIndex]
  const trip = tripSummary(state)
  const alertState = deadMan.sosDispatched
    ? 'SOS TRANSMIS'
    : deadMan.active
      ? `VIE ${deadMan.secondsRemaining}s`
      : activeAlert
        ? activeAlert.title
        : 'NOMINAL'

  return (
    <PulseShell current="hq">
      <div className={styles.page}>
        <div className={styles.inner}>
          <header className={`${styles.header} ${styles.wide}`}>
            <p className={styles.kicker}>Télé-assistance vie — Star Command</p>
            <h1 className={styles.title}>Star Command — NamibPulse X1</h1>
            <p className={styles.intro}>
              Le QG suit Léa en direct : pouls, eau et énergie remontés par sa montre, alertes et SOS, équipe de l'expédition
              et aventuriers en liaison terminal.
            </p>
          </header>

          <section className={styles.card} aria-labelledby="hq-telemetry">
            <h2 id="hq-telemetry" className={styles.cardTitle}>Flux montre en direct</h2>
            <div className={styles.watchScreen}>
              <div className={styles.screenTop}>
                <span className={styles.bigBpm}>{watch.bpm} BPM</span>
                <span className={`${styles.state} ${alertState === 'NOMINAL' ? styles.stateOk : styles.stateDanger}`}>{alertState}</span>
              </div>
              <EcgWaveform bpm={watch.bpm} />
              <div className={styles.metrics}>
                <span><MetricIcon kind="drop" /> Eau : {formatPercent(watch.hydrationPct)}</span>
                <span><MetricIcon kind="bolt" /> Énergie : {formatPercent(watch.energyPct)}</span>
                <span><MetricIcon kind="temp" /> Air : {watch.ambientTempC} °C</span>
                <span>Vigilance : {formatPercent(watch.vigilancePct)}</span>
              </div>
            </div>
          </section>

          <section className={styles.card} aria-labelledby="hq-position">
            <h2 id="hq-position" className={styles.cardTitle}>Position et progression</h2>
            <strong className={styles.lead}>Étapes validées : {trip.stepsDone} sur {trip.stepsTotal}</strong>
            <span>Étape active : {currentStep?.title ?? 'Hélisurface'}</span>
            <span>Cap : {state.headingLabel}</span>
            <span>GPS : {state.gpsCoords}</span>
          </section>

          <HqWatchAlerts />

          <section className={styles.card} aria-labelledby="hq-events">
            <h2 id="hq-events" className={styles.cardTitle}>Journal temps réel</h2>
            <ul className={styles.events}>
              {state.events.slice(0, 8).map((evt) => (
                <li key={evt.id}>{evt.message}</li>
              ))}
            </ul>
          </section>

          {connect ? (
            <div className={styles.team}>
              <ErrorBoundary label="Équipe de l'expédition">
                <HqTeamRoster connect={connect} onNavigate={onNavigate} />
              </ErrorBoundary>
            </div>
          ) : null}

          <div className={styles.wide}>{liaison}</div>
        </div>
      </div>
    </PulseShell>
  )
}
