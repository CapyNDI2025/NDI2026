import type { NamibPulseState, PulseAlert } from '../types.ts'
import { ALERT_THRESHOLDS, type AlertMetric } from '../vitals.ts'
import type { WatchAlert } from './channel.ts'

/** Vital behind each threshold alert; hazards (storm, snake) are not measured by the watch. */
const METRIC_OF: Partial<Record<PulseAlert['kind'], AlertMetric>> = { stress: 'bpm', thirst: 'hydrationPct', hunger: 'energyPct' }

const METRIC_TEXT: Record<AlertMetric, { readonly label: string; readonly unit: string }> = {
  bpm: { label: 'Pouls', unit: 'BPM' },
  hydrationPct: { label: 'Eau', unit: '%' },
  energyPct: { label: 'Énergie', unit: '%' },
}

const NUMBER = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

/** The alert to send to Star Command when `next` raised a new threshold alert, `null` otherwise. */
export function detectWatchAlert(previous: NamibPulseState, next: NamibPulseState, simulated: boolean): WatchAlert | null {
  const alert = next.activeAlert
  const metric = alert && alert.id !== previous.activeAlert?.id ? METRIC_OF[alert.kind] : undefined
  if (!alert || !metric) {
    return null
  }
  return { id: alert.id, metric, value: next.watch[metric], threshold: ALERT_THRESHOLDS[metric], at: Date.parse(next.updatedAt), simulated }
}

/** « Pouls 144 BPM, seuil 130 BPM » */
export function describeWatchAlert({ metric, value, threshold }: WatchAlert): string {
  const { label, unit } = METRIC_TEXT[metric]
  return `${label} ${NUMBER.format(value)} ${unit}, seuil ${NUMBER.format(threshold)} ${unit}`
}
