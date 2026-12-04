import type { WatchTelemetry } from '../namib-pulse/types.ts'
import { bpmTone, hydrationTone, type VitalTone } from '../namib-pulse/vitals.ts'
import type { CampWeather } from './weather.ts'

/** Three steps of advice, from « go but drink » to « do not leave the camp ». */
export type HeatRiskLevel = 'vigilance' | 'danger' | 'reporter'

export interface HeatRisk {
  readonly level: HeatRiskLevel
  readonly score: number
  /** Short sentence a tired explorer reads at a glance. */
  readonly headline: string
  readonly advice: string
  /** Every factor that raised the score, in plain words. */
  readonly reasons: readonly string[]
}

/** Score from which the departure is postponed, then from which the outing is dangerous. */
export const HEAT_RISK_THRESHOLDS = { reporter: 5, danger: 3 } as const

const TONE_POINTS: Record<VitalTone, number> = { ok: 0, warn: 1, danger: 2 }

const ADVICE: Record<HeatRiskLevel, Pick<HeatRisk, 'headline' | 'advice'>> = {
  reporter: {
    headline: 'Reporter le départ : risque de coup de chaleur',
    advice: 'Restez à l’ombre du camp, buvez 500 ml et repartez après 18 h.',
  },
  danger: {
    headline: 'Danger : chaleur forte',
    advice: 'Sortie courte seulement, eau à portée de main, pause à l’ombre toutes les 30 min.',
  },
  vigilance: {
    headline: 'Vigilance : conditions supportables',
    advice: 'Buvez régulièrement et gardez un œil sur votre pouls.',
  },
}

/** Points given by the air temperature: the heat itself is the first danger. */
function airPoints(airC: number): number {
  if (airC >= 45) return 3
  if (airC >= 40) return 2
  return airC >= 35 ? 1 : 0
}

type Factor = readonly [points: number, reason: string]

function factors(weather: CampWeather, watch: Pick<WatchTelemetry, 'bpm' | 'hydrationPct'>): readonly Factor[] {
  const hot = weather.airC >= 35
  return [
    [airPoints(weather.airC), `air ${weather.airC} °C`],
    [weather.groundC >= 60 ? 1 : 0, `sol ${weather.groundC} °C`],
    [hot && weather.humidityPct >= 40 ? 1 : 0, `air humide ${weather.humidityPct} %, la sueur ne refroidit plus`],
    [hot && weather.windKmh < 10 ? 1 : 0, `vent faible ${weather.windKmh} km/h`],
    [TONE_POINTS[bpmTone(watch.bpm)], `pouls ${watch.bpm} BPM`],
    [TONE_POINTS[hydrationTone(watch.hydrationPct)], `eau ${Math.round(watch.hydrationPct)} %`],
  ]
}

/** Heat stroke risk from the camp weather and Léa's own pulse and hydration, read on NamibPulse X1. */
export function assessHeatRisk(weather: CampWeather, watch: Pick<WatchTelemetry, 'bpm' | 'hydrationPct'>): HeatRisk {
  const raised = factors(weather, watch).filter(([points]) => points > 0)
  const score = raised.reduce((sum, [points]) => sum + points, 0)
  let level: HeatRiskLevel = 'vigilance'
  if (score >= HEAT_RISK_THRESHOLDS.reporter) level = 'reporter'
  else if (score >= HEAT_RISK_THRESHOLDS.danger) level = 'danger'
  return { level, score, ...ADVICE[level], reasons: raised.map(([, reason]) => reason) }
}
