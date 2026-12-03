import { formatPercent } from '../format.ts'
import type { NamibPulseState } from '../types.ts'
import styles from '../pulse.module.css'
import { MetricIcon } from './IllustratedIcons.tsx'

interface WatchHudBarProps {
  readonly state: NamibPulseState
  readonly onOpenWatch: () => void
}

/** Permanent top bar with the live NamibPulse X1 vitals and a dedicated button to open /montre. */
export function WatchHudBar({ state, onOpenWatch }: WatchHudBarProps) {
  const { watch, activeAlert, deadMan } = state
  const beatDuration = `${Number((60 / Math.max(40, watch.bpm)).toFixed(2))}s`
  const bpmClass = watch.bpm > 130 ? styles.hudDanger : watch.bpm > 105 ? styles.hudWarn : styles.hudOk
  const waterClass = watch.hydrationPct < 30 ? styles.hudDanger : watch.hydrationPct < 45 ? styles.hudWarn : ''
  const energyClass = watch.energyPct < 25 ? styles.hudDanger : ''
  const qgAlert = Boolean(activeAlert || deadMan.active)

  return (
    <section className={styles.hudBar} aria-label="Constantes NamibPulse X1">
      <span className={`${styles.hudPill} ${bpmClass}`}>
        <span className={styles.heartPulse} style={{ animationDuration: beatDuration }}>
          <MetricIcon kind="heart" />
        </span>
        <span><span className={styles.srOnly}>Pouls </span>{watch.bpm}<span className={styles.srOnly}> BPM</span></span>
      </span>

      <span className={`${styles.hudPill} ${waterClass}`}>
        <MetricIcon kind="drop" />
        <span><span className={styles.srOnly}>Eau </span>{formatPercent(watch.hydrationPct)}</span>
      </span>

      <span className={`${styles.hudPill} ${energyClass}`}>
        <MetricIcon kind="bolt" />
        <span><span className={styles.srOnly}>Énergie </span>{formatPercent(watch.energyPct)}</span>
      </span>

      <span className={`${styles.hudPill} ${qgAlert ? styles.hudDanger : styles.hudOk}`}>
        {qgAlert ? 'ALERTE' : 'QG OK'}
      </span>

      <button type="button" className={`${styles.hudPill} ${styles.hudButton}`} onClick={onOpenWatch} aria-label="Ouvrir la montre NamibPulse X1">
        <MetricIcon kind="watch" />
      </button>
    </section>
  )
}
