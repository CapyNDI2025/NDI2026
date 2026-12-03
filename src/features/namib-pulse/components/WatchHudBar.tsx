import type { ReactNode } from 'react'
import type { NamibPulseState } from '../types.ts'
import { bpmTone, energyTone, hydrationTone, isHeartRacing, type VitalTone } from '../vitals.ts'
import pulse from '../pulse.module.css'
import { MetricIcon } from './IllustratedIcons.tsx'
import styles from './hud.module.css'

interface WatchHudBarProps {
  readonly state: NamibPulseState
  readonly onOpenWatch: () => void
}

interface StatProps {
  readonly icon: ReactNode
  readonly name: string
  readonly value: number
  readonly unit: string
  readonly tone: VitalTone
}

function Stat({ icon, name, value, unit, tone }: StatProps) {
  return (
    <span className={styles.stat} data-tone={tone}>
      {icon}
      <span>
        <span className={pulse.srOnly}>{name} </span>
        {Math.round(value)}
        <span className={styles.unit}>{unit}</span>
      </span>
    </span>
  )
}

/** Sticky top bar with Léa's live vitals, the HQ link status and the way to the watch. */
export function WatchHudBar({ state, onOpenWatch }: WatchHudBarProps) {
  const { watch, activeAlert, deadMan } = state
  const qgAlert = Boolean(activeAlert || deadMan.active)
  const heart = (
    <span className={isHeartRacing(watch.bpm) ? styles.heartRacing : styles.heart}>
      <MetricIcon kind="heart" />
    </span>
  )

  return (
    <section className={styles.bar} aria-label="Constantes NamibPulse X1">
      <Stat icon={heart} name="Pouls" value={watch.bpm} unit=" BPM" tone={bpmTone(watch.bpm)} />
      <Stat icon={<MetricIcon kind="drop" />} name="Eau" value={watch.hydrationPct} unit=" %" tone={hydrationTone(watch.hydrationPct)} />
      <Stat icon={<MetricIcon kind="bolt" />} name="Énergie" value={watch.energyPct} unit=" %" tone={energyTone(watch.energyPct)} />
      <span className={styles.link} data-alert={qgAlert}>
        <span className={styles.linkDot} aria-hidden="true" />
        {qgAlert ? 'Alerte' : 'QG'}
        <span className={pulse.srOnly}>{qgAlert ? ' : alerte transmise' : ' : liaison établie'}</span>
      </span>
      <button type="button" className={styles.watchButton} onClick={onOpenWatch} aria-label="Ouvrir la montre NamibPulse X1">
        <MetricIcon kind="watch" />
      </button>
    </section>
  )
}
