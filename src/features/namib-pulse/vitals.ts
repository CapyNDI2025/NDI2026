import type { WatchTelemetry } from './types.ts'

/** How worrying a vital is: drives the colour of every gauge, pill and ring. */
export type VitalTone = 'ok' | 'warn' | 'danger'

/** Heart rate: amber above 105 BPM (effort), red above 130 BPM (the alert threshold). */
export function bpmTone(bpm: number): VitalTone {
  if (bpm > 130) return 'danger'
  return bpm > 105 ? 'warn' : 'ok'
}

/** Hydration: amber under 45 %, red under the 30 % alert threshold. */
export function hydrationTone(pct: number): VitalTone {
  if (pct < 30) return 'danger'
  return pct < 45 ? 'warn' : 'ok'
}

/** Energy: amber under 40 %, red under the 25 % alert threshold. */
export function energyTone(pct: number): VitalTone {
  if (pct < 25) return 'danger'
  return pct < 40 ? 'warn' : 'ok'
}

/** The heart only beats on screen when the pulse is high enough to deserve attention. */
export function isHeartRacing(bpm: number): boolean {
  return bpm > 105
}

/** Share of a ring to draw, in percent of its length, whatever the sensor sends. */
export function ringFill(pct: number): number {
  return Math.round(Math.min(100, Math.max(0, pct)))
}

/** One sentence a screen reader can say for the whole watch face. */
export function describeVitals(watch: WatchTelemetry): string {
  return [
    `Pouls ${watch.bpm} BPM`,
    `eau ${ringFill(watch.hydrationPct)} %`,
    `énergie ${ringFill(watch.energyPct)} %`,
    `${watch.ambientTempC} °C`,
  ].join(', ')
}

const NAMIB_CLOCK = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  timeZone: 'Africa/Windhoek',
})

/** Time of an event on Léa's wrist: Namibian local time, whatever the viewer's time zone. */
export function namibClock(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '--:--:--' : NAMIB_CLOCK.format(date)
}
