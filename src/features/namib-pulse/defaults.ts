import { ambientTempC } from './sensors.ts'
import type { JourneyStepMeta, NamibPulseState } from './types.ts'

export const JOURNEY_STEPS: readonly JourneyStepMeta[] = [
  { id: 'camp-check', title: 'Camp', badge: 'Réveil', offset: 'center' },
  { id: 'pack-prep', title: 'Sac 4x4', badge: 'Matériel', offset: 'left' },
  { id: 'dune-stress', title: 'Dune Est', badge: 'Rythme', offset: 'right' },
  { id: 'thirst-hunger', title: 'Cagnard', badge: 'Énergie', offset: 'center' },
  { id: 'desert-nav', title: 'Cap Erg', badge: 'Météo', offset: 'left' },
  { id: 'helipad-finish', title: 'Hélisurface', badge: 'Bilan', offset: 'center' },
]

/** Seconds of walking needed to reach the Cap Erg beacon. */
export const CROSSING_TICKS = 8

let fallbackSeq = 0

/** Generates a unique event identifier without using Math.random. */
export function createPulseEventId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  fallbackSeq += 1
  return `${prefix}-${fallbackSeq}`
}

/** Day of the 121-day expedition the demo opens on; it also seeds the weather of the camp. */
const START_DAY = 47

/** Creates the initial NamibPulse X1 state for Day 47 of the 121-day expedition. */
export function createInitialPulseState(nowIso = new Date().toISOString()): NamibPulseState {
  return {
    dayNumber: START_DAY,
    tickCount: 0,
    unlockedIndex: 0,
    activeStep: null,
    watch: {
      bpm: 74,
      hydrationPct: 78,
      energyPct: 82,
      ambientTempC: ambientTempC(nowIso, START_DAY),
      vigilancePct: 97,
    },
    recovery: { breathing: false, drinkingSec: 0, eatingSec: 0 },
    campTasks: [
      { id: 'solar', label: 'Panneaux solaires', checked: false },
      { id: 'wind', label: 'Éolienne', checked: false },
      { id: 'sentinel', label: 'Périmètre CH2019', checked: false },
    ],
    expeditionMode: 'recon-3h',
    connectedGear: [
      { id: 'watch', label: 'NamibPulse X1', batteryPct: 96 },
      { id: 'radio', label: 'Radio satellite', batteryPct: 91 },
      { id: 'rover', label: 'Robot 4x4 QrX16', batteryPct: 94 },
    ],
    packItems: [
      { id: 'water', label: 'Gourdes', checked: false, weightKg: 4, essential: true },
      { id: 'rations', label: 'Rations', checked: false, weightKg: 2, essential: true },
      { id: 'cables', label: 'Connectique', checked: false, weightKg: 1, essential: true },
      { id: 'kit', label: 'Secours', checked: false, weightKg: 1.5, essential: true },
      { id: 'chair', label: 'Chaise pliante', checked: false, weightKg: 3, essential: false },
      { id: 'drone', label: 'Drone photo', checked: false, weightKg: 2, essential: false },
    ],
    activeAlert: null,
    envHazard: null,
    deadMan: { active: false, secondsRemaining: 15, sosDispatched: false },
    feedback: null,
    crossing: { walkedTicks: 0, hazardAtTick: null, hazard: 'storm' },
    stats: { distanceKm: 0, peakBpm: 74, waterConsumedMl: 0 },
    headingLabel: '045° NE',
    gpsCoords: '24.75°S · 15.28°E',
    events: [
      {
        id: createPulseEventId('boot'),
        timestamp: nowIso,
        severity: 'info',
        message: 'NamibPulse X1 synchronisée au poignet.',
      },
    ],
    updatedAt: nowIso,
  }
}
