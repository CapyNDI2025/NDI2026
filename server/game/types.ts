import type { ExpeditionRole } from '../../src/features/account-lifecycle/types.ts'
import type {
  EvacuationDestination,
  ExpeditionProfileId,
  FatigueLevel,
  HydrationLevel,
  NamibMissionState,
} from '../../src/features/namib-flow/types.ts'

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
type Phase = 'cards' | 'outing' | 'day-over' | 'mission-over'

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

/** Action de l'aventurier, déjà convertie depuis les valeurs françaises de `action=`. */
export type GameAction =
  | { readonly kind: 'sante'; readonly fatigue: FatigueLevel; readonly hydration: HydrationLevel }
  | { readonly kind: 'valider' }
  | { readonly kind: 'reporter' }
  | { readonly kind: 'avancer' }
  | { readonly kind: 'acquitter' }
  | { readonly kind: 'vivant' }
  | { readonly kind: 'dormir' }
  | { readonly kind: 'recommencer' }
  | { readonly kind: 'reparer'; readonly system: string }
  | { readonly kind: 'sortie'; readonly profile: ExpeditionProfileId }
  | { readonly kind: 'cocher'; /** Identifiant d'objet, ou `tout`. */ readonly item: string }
  | { readonly kind: 'recharger'; readonly device: 'smartphone' | 'radio' | 'qrx16' }
  | { readonly kind: 'evacuer'; readonly to: EvacuationDestination }

/** Chaque action indexée par son `kind`, pour les tables de gestionnaires. */
export type ActionMap = { readonly [A in GameAction as A['kind']]: A }
export type ActionKind = keyof ActionMap
