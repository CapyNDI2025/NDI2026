import type { NamibPulseState } from '../types.ts'
import styles from '../pulse.module.css'
import { MetricIcon } from './IllustratedIcons.tsx'

interface WatchHudBarProps {
  readonly state: NamibPulseState
  readonly onOpenWatch: () => void
}

/** Permanent top HUD bar displaying live NamibPulse X1 telemetry; tapping opens /montre. */
export function WatchHudBar({ state, onOpenWatch }: WatchHudBarProps) {
  const { watch, activeAlert, deadMan } = state
  const beatDuration = `${Number((60 / Math.max(40, watch.bpm)).toFixed(2))}s`
  const bpmClass = watch.bpm > 130 ? styles.hudDanger : watch.bpm > 105 ? styles.hudWarn : styles.hudOk
  const waterClass = watch.hydrationPct < 30 ? styles.hudDanger : watch.hydrationPct < 45 ? styles.hudWarn : ''
  const energyClass = watch.energyPct < 25 ? styles.hudDanger : ''
  const qgAlert = Boolean(activeAlert || deadMan.active)

  return (
    <button
      type="button"
      className={styles.hudBar}
      onClick={onOpenWatch}
      aria-label="Ouvrir la montre NamibPulse X1"
    >
      <span className={`${styles.hudPill} ${bpmClass}`}>
        <span className={styles.heartPulse} style={{ animationDuration: beatDuration }}>
          <MetricIcon kind="heart" />
        </span>
        <span>{watch.bpm}</span>
      </span>

      <span className={`${styles.hudPill} ${waterClass}`}>
        <MetricIcon kind="drop" />
        <span>{Math.round(watch.hydrationPct)}%</span>
      </span>

      <span className={`${styles.hudPill} ${energyClass}`}>
        <MetricIcon kind="bolt" />
        <span>{Math.round(watch.energyPct)}%</span>
      </span>

      <span className={styles.hudPill}>
        <MetricIcon kind="temp" />
        <span>{watch.ambientTempC}°</span>
      </span>

      <span className={`${styles.hudPill} ${qgAlert ? styles.hudDanger : styles.hudOk}`}>
        <span>{qgAlert ? 'ALERTE' : 'QG OK'}</span>
      </span>
    </button>
  )
}
