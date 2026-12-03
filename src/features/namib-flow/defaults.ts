import type { CardId, ExpeditionProfile, ExpeditionProfileId, NamibMissionState } from './types.ts'

export const CARD_ORDER: readonly CardId[] = [
  'health-check',
  'camp-maintenance',
  'expedition-select',
  'pack-check',
  'go-no-go',
  'raid-cockpit',
]

export const CARD_TITLES: Readonly<Record<CardId, string>> = {
  'health-check': 'Bilan santé matinal',
  'camp-maintenance': 'Maintenance camp & survie',
  'expedition-select': 'Choix de la sortie',
  'pack-check': 'Vérification du paquetage',
  'go-no-go': 'Décision de départ',
  'raid-cockpit': 'Cockpit de navigation',
}

export const EXPEDITION_PROFILES: Readonly<Record<ExpeditionProfileId, ExpeditionProfile>> = {
  'recon-3h': {
    id: 'recon-3h',
    label: 'Reconnaissance 3h',
    durationLabel: '3 heures · Secteur proche',
    summary: 'Relevé thermique rapide autour du camp de base.',
    durationHours: 3,
    baseWaterLiters: 2.5,
    baseRations: 1,
    baseEnergyWh: 120,
  },
  'raid-4d': {
    id: 'raid-4d',
    label: 'Raid 4 jours avec QrX16',
    durationLabel: '96 heures · Autonomie étendue',
    summary: 'Expédition scientifique longue portée assistée par QrX16.',
    durationHours: 96,
    baseWaterLiters: 18,
    baseRations: 12,
    baseEnergyWh: 1600,
  },
}

let fallbackCounter = 0

/** Generates a unique identifier without using Math.random. */
export function createEventId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  fallbackCounter += 1
  return `${prefix}-${fallbackCounter}`
}

/** Creates a deterministic initial mission state for Day 47 in the Namib Desert. */
export function createInitialMissionState(nowIso = new Date().toISOString()): NamibMissionState {
  return {
    dayNumber: 47,
    currentCard: 'health-check',
    weather: {
      airTempC: 43,
      groundTempC: 67,
      windKmh: 18,
      humidityPct: 14,
      risk: 'elevated',
      forecastSummary: '+2h : 45 °C · vent 22 km/h · ciel dégagé',
      stormImminent: false,
    },
    gps: {
      latitude: '24.75°S',
      longitude: '15.28°E',
      headingDeg: 45,
      headingLabel: '045° NE',
      campDistanceKm: 0,
      helipadDistanceKm: 3.2,
      waypointLabel: 'Camp de base Namib-01',
    },
    health: { fatigue: 'fresh', hydration: 'good', heartRateBpm: 74, confirmed: false },
    campSystems: [
      { id: 'solar', label: 'Panneaux solaires', detail: 'Rendement réduit à 64 % (dépôt de sable)', status: 'anomaly', actionLabel: 'Lancer dépoussiérage' },
      { id: 'wind', label: 'Éoliennes', detail: 'Turbine stable · 18 km/h', status: 'ok', actionLabel: 'Vérifier' },
      { id: 'qrx16', label: 'Robot QrX16', detail: 'Télémétrie nominale · prêt', status: 'ok', actionLabel: 'Vérifier' },
      { id: 'ch2019', label: 'Sentinelle CH2019', detail: 'Périmètre camp actif · aucune intrusion', status: 'ok', actionLabel: 'Vérifier' },
    ],
    expeditionProfile: 'recon-3h',
    requirements: { waterLiters: 3, foodRations: 1, energyWh: 150 },
    connectedDevices: [
      { id: 'smartphone', label: 'Smartphone terrain', batteryPct: 92, status: 'ok' },
      { id: 'radio', label: 'Radio satellite', batteryPct: 88, status: 'ok' },
      { id: 'qrx16', label: 'Robot QrX16', batteryPct: 94, status: 'ok' },
    ],
    physicalItems: [
      { id: 'water', label: 'Réserve d’eau', checked: false },
      { id: 'food', label: 'Vivres & électrolytes', checked: false },
      { id: 'connectors', label: 'Connectique adaptée QrX16', checked: false },
      { id: 'first-aid', label: 'Trousse de secours', checked: false },
    ],
    vigilance: 'normal',
    lastReactionMs: 1200,
    immobileSeconds: 0,
    activeAlert: null,
    deadMan: { active: false, secondsRemaining: 15, sosDispatched: false, triggeredReason: null },
    feedback: null,
    evacuation: { active: false, destination: null, dispatchedAt: null },
    expeditionPostponed: false,
    raidProgressPct: 0,
    events: [
      { id: createEventId('init'), timestamp: nowIso, source: 'system', severity: 'info', message: 'Liaison Star Command établie · Jour 47/121 initialisé.' },
    ],
    updatedAt: nowIso,
  }
}
