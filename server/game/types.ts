import type { ExpeditionRole } from '../../src/features/account-lifecycle/types.ts'
import type { FatigueLevel, HydrationLevel, NamibMissionState } from '../../src/features/namib-flow/types.ts'

/** Imprévus possibles pendant une sortie. */
export type IncidentType = 'snake' | 'storm' | 'heatstroke' | 'battery' | 'deadman'

/** Imprévu prévu par la graine, déclenché quand la progression atteint `atPct`. */
export interface PlannedIncident {
  readonly atPct: 45 | 70 | 95
  readonly type: IncidentType
}

/** Imprévu en cours : `device` désigne l'appareil à recharger pour une batterie critique. */
export interface ActiveIncident {
  readonly type: IncidentType
  readonly mistakes: number
  readonly device: 'radio' | 'qrx16' | null
  /** Médecine : la première erreur sur un coup de chaleur a déjà été pardonnée. */
  readonly graceUsed?: boolean
}

/** Phase de la journée tenue par le terminal (indépendante de `currentCard`). */
export type Phase = 'cards' | 'outing' | 'day-over' | 'mission-over'

/** Issue de la sortie du jour. */
export type Outcome = 'none' | 'success' | 'postponed' | 'evacuated' | 'rescued'

export interface Discovery {
  readonly label: string
  readonly points: number
}

export interface RunStats {
  readonly daysLived: number
  readonly outingsDone: number
  readonly discoveries: readonly string[]
  readonly incidentsHandled: number
  readonly evacuations: number
  readonly points: number
}

/** Partie d'un aventurier : ses propres jours, de 1 à `totalDays`. */
export interface RunState {
  readonly version: 1
  readonly accountId: string
  readonly seed: number
  readonly role: ExpeditionRole
  readonly day: number
  readonly totalDays: number
  readonly phase: Phase
  readonly mission: NamibMissionState
  readonly pending: readonly PlannedIncident[]
  readonly incident: ActiveIncident | null
  readonly outcome: Outcome
  readonly condition: { readonly fatigue: FatigueLevel; readonly hydration: HydrationLevel }
  readonly hqUsed: { readonly resupply: boolean; readonly helico: boolean }
  readonly stats: RunStats
}

/** Résultat d'une action : un refus garde `accepted: false` et explique pourquoi dans `message`. */
export interface GameResult {
  readonly run: RunState
  readonly accepted: boolean
  readonly message: string
}
