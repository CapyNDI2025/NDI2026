import { formatPercent } from './format.ts'
import type { WatchTelemetry } from './types.ts'

/** How worrying a vital is: drives the colour of every gauge, pill and ring. */
export type VitalTone = 'ok' | 'warn' | 'danger'

/** Alert thresholds of the watch: the pulse alerts above its value, water and energy below theirs. */
export const ALERT_THRESHOLDS = { bpm: 130, hydrationPct: 30, energyPct: 25 } as const satisfies Partial<Record<keyof WatchTelemetry, number>>

/** Vital that can raise an alert. */
export type AlertMetric = keyof typeof ALERT_THRESHOLDS

/** Heart rate: amber above 105 BPM (effort), red above the alert threshold. */
export function bpmTone(bpm: number): VitalTone {
  if (bpm > ALERT_THRESHOLDS.bpm) return 'danger'
  return bpm > 105 ? 'warn' : 'ok'
}

/** Hydration: amber under 45 %, red under the alert threshold. */
export function hydrationTone(pct: number): VitalTone {
  if (pct < ALERT_THRESHOLDS.hydrationPct) return 'danger'
  return pct < 45 ? 'warn' : 'ok'
}

/** Energy: amber under 40 %, red under the alert threshold. */
export function energyTone(pct: number): VitalTone {
  if (pct < ALERT_THRESHOLDS.energyPct) return 'danger'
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

/** One sentence a screen reader can say for the whole watch face, with the same percentages as the gauges. */
export function describeVitals(watch: WatchTelemetry): string {
  return [
    `Pouls ${watch.bpm} BPM`,
    `eau ${formatPercent(watch.hydrationPct)}`,
    `énergie ${formatPercent(watch.energyPct)}`,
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
export function namibClock(at: string | number): string {
  const date = new Date(at)
  return Number.isNaN(date.getTime()) ? '--:--:--' : NAMIB_CLOCK.format(date)
}

/** Hour of the day on Léa's wrist, minutes as a fraction (14.5 at half past two), `NaN` for an unreadable date. */
export function namibHour(at: string | number): number {
  const [hours, minutes] = namibClock(at).split(':').map(Number)
  return Number(hours) + Number(minutes) / 60
}
