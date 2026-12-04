import type { ExpeditionRole } from '../../src/features/account-lifecycle/types.ts'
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

/** Atout de chaque rôle, affiché sur la journée et la fiche. */
export const ROLE_PERKS: Readonly<Record<ExpeditionRole, string>> = {
  explorer: 'un palier de plus à chaque avancée en raid',
  medic: 'jamais épuisé au réveil, 1re erreur de chaleur pardonnée',
  logistician: 'eau et vivres prêts chaque matin, batteries économes',
  scientist: 'points des découvertes doublés',
}
