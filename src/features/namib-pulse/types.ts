export type JourneyStepId =
  | 'camp-check'
  | 'pack-prep'
  | 'dune-stress'
  | 'thirst-hunger'
  | 'desert-nav'
  | 'helipad-finish'

export type BreachScenario = 'stress' | 'thirst' | 'hunger' | 'immobility'
export type EnvHazard = 'storm' | 'snake'
export type ExpeditionMode = 'recon-3h' | 'raid-4d'
export type PathOffset = 'center' | 'left' | 'right'
export type MascotMood = 'calm' | 'attentive' | 'alert'

export interface WatchTelemetry {
  readonly bpm: number
  readonly hydrationPct: number
  readonly energyPct: number
  readonly ambientTempC: number
  readonly vigilancePct: number
}

export interface RecoveryState {
  readonly breathing: boolean
  readonly drinkingSec: number
  readonly eatingSec: number
}

export interface JourneyStepMeta {
  readonly id: JourneyStepId
  readonly title: string
  readonly badge: string
  readonly offset: PathOffset
}

export interface ChecklistItem {
  readonly id: string
  readonly label: string
  readonly checked: boolean
}

/** Pack item: essentials are required, extras only add weight. */
export interface PackItem extends ChecklistItem {
  readonly weightKg: number
  readonly essential: boolean
}

export interface ConnectedGear {
  readonly id: 'watch' | 'radio' | 'rover'
  readonly label: string
  readonly batteryPct: number
}

export interface PulseAlert {
  readonly id: string
  readonly kind: BreachScenario | EnvHazard
  readonly title: string
  readonly instruction: string
}

export interface DeadManTimer {
  readonly active: boolean
  readonly secondsRemaining: number
  readonly sosDispatched: boolean
}

export interface RaidStats {
  readonly distanceKm: number
  readonly peakBpm: number
  readonly waterConsumedMl: number
}

export interface StepFeedback {
  readonly tone: 'success' | 'danger'
  readonly title: string
  readonly detail: string
  /** Tick at which an automatic success closes the step sheet on its own. */
  readonly closeAtTick?: number
}

export interface PulseEvent {
  readonly id: string
  readonly timestamp: string
  readonly severity: 'info' | 'warning' | 'critical' | 'success'
  readonly message: string
}

/** Cap Erg crossing: ticks walked towards the beacon and the hazard waiting on the way. */
export interface CrossingState {
  readonly walkedTicks: number
  readonly hazardAtTick: number | null
  readonly hazard: EnvHazard
}

export interface NamibPulseState {
  readonly dayNumber: number
  readonly tickCount: number
  readonly unlockedIndex: number
  readonly activeStep: JourneyStepId | null
  readonly watch: WatchTelemetry
  readonly recovery: RecoveryState
  readonly campTasks: readonly ChecklistItem[]
  readonly expeditionMode: ExpeditionMode
  readonly connectedGear: readonly ConnectedGear[]
  readonly packItems: readonly PackItem[]
  readonly activeAlert: PulseAlert | null
  readonly envHazard: EnvHazard | null
  readonly deadMan: DeadManTimer
  readonly feedback: StepFeedback | null
  readonly crossing: CrossingState
  readonly stats: RaidStats
  readonly headingLabel: string
  readonly gpsCoords: string
  readonly events: readonly PulseEvent[]
  readonly updatedAt: string
}
