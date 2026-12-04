import type { FatigueLevel, HydrationLevel } from '../../src/features/namib-flow/types.ts'
import type { IncidentType } from './types.ts'

/** Libellés français affichés à l'aventurier. */
export const FATIGUE_LABELS: Readonly<Record<FatigueLevel, string>> = {
  fresh: 'frais',
  tired: 'fatigué',
  exhausted: 'épuisé',
}

export const HYDRATION_LABELS: Readonly<Record<HydrationLevel, string>> = {
  good: 'bonne',
  moderate: 'moyenne',
  low: 'faible',
}

export const INCIDENT_LABELS: Readonly<Record<IncidentType, string>> = {
  snake: 'serpent',
  storm: 'tempête de sable',
  heatstroke: 'coup de chaleur',
  battery: 'batterie critique',
  deadman: 'homme mort',
}
