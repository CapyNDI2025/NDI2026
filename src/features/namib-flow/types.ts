export type CardId =
  | 'health-check'
  | 'camp-maintenance'
  | 'expedition-select'
  | 'pack-check'
  | 'go-no-go'
  | 'raid-cockpit'

export type FatigueLevel = 'fresh' | 'tired' | 'exhausted'
export type HydrationLevel = 'good' | 'moderate' | 'low'
export type VigilanceLevel = 'normal' | 'fatigue' | 'critical'
export type RiskLevel = 'normal' | 'elevated' | 'critical'
export type MascotMood = 'calm' | 'attentive' | 'alert'
export type ExpeditionProfileId = 'recon-3h' | 'raid-4d'
export type AlertType = 'snake' | 'storm' | 'heatstroke'
export type CampSystemStatus = 'ok' | 'anomaly'
export type EventSeverity = 'info' | 'warning' | 'critical' | 'success'
export type EvacuationDestination = 'camp' | 'helipad'

export interface WeatherState {
  readonly airTempC: number
  readonly groundTempC: number
  readonly windKmh: number
  readonly humidityPct: number
  readonly risk: RiskLevel
  readonly forecastSummary: string
  readonly stormImminent: boolean
}

export interface GpsState {
  readonly latitude: string
  readonly longitude: string
  readonly headingDeg: number
  readonly headingLabel: string
  readonly campDistanceKm: number
  readonly helipadDistanceKm: number
  readonly waypointLabel: string
}

export interface HealthSnapshot {
  readonly fatigue: FatigueLevel
  readonly hydration: HydrationLevel
  readonly heartRateBpm: number
  readonly confirmed: boolean
}

export interface CampSystem {
  readonly id: string
  readonly label: string
  readonly detail: string
  readonly status: CampSystemStatus
  readonly actionLabel: string
}

export interface ConnectedDevice {
  readonly id: 'smartphone' | 'radio' | 'qrx16'
  readonly label: string
  readonly batteryPct: number
  readonly status: CampSystemStatus
}

export interface PhysicalPackItem {
  readonly id: string
  readonly label: string
  readonly checked: boolean
}

export interface PackRequirements {
  readonly waterLiters: number
  readonly foodRations: number
  readonly energyWh: number
}

export interface ExpeditionProfile {
  readonly id: ExpeditionProfileId
  readonly label: string
  readonly durationLabel: string
  readonly summary: string
  readonly durationHours: number
  readonly baseWaterLiters: number
  readonly baseRations: number
  readonly baseEnergyWh: number
}

export interface ActiveAlert {
  readonly id: string
  readonly type: AlertType
  readonly title: string
  readonly summary: string
  readonly zoneOrDetail: string
  readonly actions: readonly string[]
  readonly confirmLabel: string
  readonly triggeredAt: string
}

export interface DeadManState {
  readonly active: boolean
  readonly secondsRemaining: number
  readonly sosDispatched: boolean
  readonly triggeredReason: string | null
}

export interface MissionEvent {
  readonly id: string
  readonly timestamp: string
  readonly source: 'explorer' | 'hq' | 'system'
  readonly severity: EventSeverity
  readonly message: string
}

export interface FeedbackBanner {
  readonly tone: 'success' | 'danger'
  readonly title: string
  readonly detail: string
}

export interface EvacuationState {
  readonly active: boolean
  readonly destination: EvacuationDestination | null
  readonly dispatchedAt: string | null
}

export interface NamibMissionState {
  readonly dayNumber: number
  readonly currentCard: CardId
  readonly weather: WeatherState
  readonly gps: GpsState
  readonly health: HealthSnapshot
  readonly campSystems: readonly CampSystem[]
  readonly expeditionProfile: ExpeditionProfileId
  readonly requirements: PackRequirements
  readonly connectedDevices: readonly ConnectedDevice[]
  readonly physicalItems: readonly PhysicalPackItem[]
  readonly vigilance: VigilanceLevel
  readonly lastReactionMs: number
  readonly immobileSeconds: number
  readonly activeAlert: ActiveAlert | null
  readonly deadMan: DeadManState
  readonly feedback: FeedbackBanner | null
  readonly evacuation: EvacuationState
  readonly expeditionPostponed: boolean
  readonly raidProgressPct: number
  readonly events: readonly MissionEvent[]
  readonly updatedAt: string
}
