import type { ReactNode } from 'react'
import { ErrorBoundary } from '../../../components/ErrorBoundary.tsx'
import type { LifecycleClient } from '../../account-lifecycle/client.ts'
import { HqTeamRoster } from '../../account-lifecycle/components/HqTeamRoster.tsx'
import { HqWatchAlerts } from '../alerts/HqWatchAlerts.tsx'
import { JOURNEY_STEPS } from '../defaults.ts'
import { formatPercent } from '../format.ts'
import { useNamibPulse } from '../useNamibPulse.ts'
import styles from '../pulse.module.css'
import { EcgWaveform } from './EcgWaveform.tsx'
import { MetricIcon } from './IllustratedIcons.tsx'
import { PulseShell } from './PulseShell.tsx'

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
  const alertState = deadMan.sosDispatched
    ? 'SOS TRANSMIS'
    : deadMan.active
      ? `VIE ${deadMan.secondsRemaining}s`
      : activeAlert
        ? activeAlert.title
        : 'NOMINAL'

  return (
    <PulseShell current="hq">
      <div className={styles.widePage}>
        <h1 className={styles.title}>Star Command — NamibPulse X1</h1>

        <div className={styles.hqGrid}>
          <section className={styles.watchBezel} aria-label="Flux montre en direct">
            <div className={styles.watchScreen}>
              <div className={styles.sheetTop}>
                <span className={styles.bigBpm}>{watch.bpm} BPM</span>
                <span className={`${styles.hudPill} ${alertState === 'NOMINAL' ? styles.hudOk : styles.hudDanger}`}>{alertState}</span>
              </div>
              <EcgWaveform bpm={watch.bpm} />
              <div className={styles.gridTwo}>
                <span><MetricIcon kind="drop" /> Eau : {formatPercent(watch.hydrationPct)}</span>
                <span><MetricIcon kind="bolt" /> Énergie : {formatPercent(watch.energyPct)}</span>
                <span><MetricIcon kind="temp" /> Air : {watch.ambientTempC} °C</span>
                <span>Vigilance : {formatPercent(watch.vigilancePct)}</span>
              </div>
            </div>
          </section>

          <section className={styles.card} aria-label="Position et progression">
            <strong>Progression arbre : {state.unlockedIndex + 1} / {JOURNEY_STEPS.length}</strong>
            <span>Étape active : {currentStep?.title ?? 'Hélisurface'}</span>
            <span>Cap : {state.headingLabel}</span>
            <span>GPS : {state.gpsCoords}</span>
          </section>
        </div>

        {connect ? (
          <ErrorBoundary label="Équipe de l'expédition">
            <HqTeamRoster connect={connect} onNavigate={onNavigate} />
          </ErrorBoundary>
        ) : null}

        {liaison}

        <HqWatchAlerts />

        <section className={styles.card} aria-label="Journal temps réel">
          <strong>Événements reçus de NamibPulse X1</strong>
          {state.events.slice(0, 8).map((evt) => (
            <span key={evt.id} className={styles.muted}>{evt.message}</span>
          ))}
        </section>
      </div>
    </PulseShell>
  )
}
