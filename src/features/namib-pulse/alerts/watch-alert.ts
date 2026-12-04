import type { NamibPulseState, PulseAlert } from '../types.ts'
import { ALERT_THRESHOLDS, type AlertMetric } from '../vitals.ts'
import type { ImmobilityAlert, ThresholdAlert, WatchAlert } from './channel.ts'

/** Vital behind each threshold alert; hazards (storm, snake) are not measured by the watch. */
const METRIC_OF: Partial<Record<PulseAlert['kind'], AlertMetric>> = { stress: 'bpm', thirst: 'hydrationPct', hunger: 'energyPct' }

const METRIC_TEXT: Record<AlertMetric, { readonly label: string; readonly unit: string }> = {
  bpm: { label: 'Pouls', unit: 'BPM' },
  hydrationPct: { label: 'Eau', unit: '%' },
  energyPct: { label: 'Énergie', unit: '%' },
}

const NUMBER = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })

/** The dead man's switch has just started counting down. Its id comes from the moment, so a replay cannot duplicate it. */
function immobilityAlert(previous: NamibPulseState, next: NamibPulseState, simulated: boolean): ImmobilityAlert | null {
  if (!next.deadMan.active || previous.deadMan.active) {
    return null
  }
  const at = Date.parse(next.updatedAt)
  return { id: `immobility-${at}`, metric: 'immobility', countdownSec: next.deadMan.secondsRemaining, at, simulated }
}

function thresholdAlert(previous: NamibPulseState, next: NamibPulseState, simulated: boolean): ThresholdAlert | null {
  const alert = next.activeAlert
  const metric = alert && alert.id !== previous.activeAlert?.id ? METRIC_OF[alert.kind] : undefined
  if (!alert || !metric) {
    return null
  }
  return { id: alert.id, metric, value: next.watch[metric], threshold: ALERT_THRESHOLDS[metric], at: Date.parse(next.updatedAt), simulated }
}

/** The alert to send to Star Command when `next` raised a new threshold alert or stopped moving, `null` otherwise. */
export function detectWatchAlert(previous: NamibPulseState, next: NamibPulseState, simulated: boolean): WatchAlert | null {
  return immobilityAlert(previous, next, simulated) ?? thresholdAlert(previous, next, simulated)
}

/** « Pouls 144 BPM, seuil 130 BPM », or « Plus de mouvement, SOS dans 15 s sans réponse » */
export function describeWatchAlert(alert: WatchAlert): string {
  if (alert.metric === 'immobility') {
    return `Plus de mouvement, SOS dans ${alert.countdownSec} s sans réponse`
  }
  const { label, unit } = METRIC_TEXT[alert.metric]
  return `${label} ${NUMBER.format(alert.value)} ${unit}, seuil ${NUMBER.format(alert.threshold)} ${unit}`
}
