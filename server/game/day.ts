import type { ExpeditionRole } from '../../src/features/account-lifecycle/types.ts'
import { createEventId, createInitialMissionState } from '../../src/features/namib-flow/defaults.ts'
import { computePackRequirements } from '../../src/features/namib-flow/logic.ts'
import type { CampSystem, NamibMissionState, RiskLevel, WeatherState } from '../../src/features/namib-flow/types.ts'
import { between, pick, roll, seedOf } from './random.ts'
import type { Discovery, IncidentType, PlannedIncident, RunState } from './types.ts'

/** Contenu d'un jour, fonction pure de (graine, jour). */
export interface DayPlan {
  readonly weather: WeatherState
  readonly anomalies: readonly string[]
  readonly recon: readonly PlannedIncident[]
  readonly raid: readonly PlannedIncident[]
  readonly reconFind: Discovery
  readonly raidFind: Discovery
}

/** Sels des tirages : un par décision, pour que chaque valeur du jour soit indépendante. */
const SALT = {
  air: 1, wind: 2, humidity: 3, anomalyCount: 4, anomalyA: 5, anomalyB: 6,
  reconChance: 8, reconStep: 9, reconType: 10, raidCount: 11, raidStep: 12, raidType: 13,
  reconFind: 16, raidFind: 17,
} as const

const STEPS: readonly PlannedIncident['atPct'][] = [45, 70, 95]
const INCIDENTS: readonly IncidentType[] = ['snake', 'storm', 'heatstroke', 'battery', 'deadman']
const FINDS: readonly string[] = [
  'Fossile de welwitschia', 'Éclat de météorite', 'Oasis cachée', 'Gravure rupestre',
  'Nid de vautours', 'Rose des sables', 'Squelette d’oryx', 'Géode',
]
const RECON_POINTS = 10
const RAID_POINTS = 40

/** Textes des systèmes du camp selon leur état (identifiants de `createInitialMissionState`). */
const CAMP_TEXTS = {
  solar: { ok: 'Rendement nominal · panneaux propres', anomaly: 'Rendement réduit à 64 % (dépôt de sable)', action: 'Lancer dépoussiérage' },
  wind: { ok: 'Turbine stable', anomaly: 'Turbine bloquée par le sable', action: 'Débloquer la turbine' },
  qrx16: { ok: 'Télémétrie nominale · prêt', anomaly: 'Télémétrie instable · recalibrage requis', action: 'Recalibrer QrX16' },
  ch2019: { ok: 'Périmètre camp actif · aucune intrusion', anomaly: 'Capteur Est muet · périmètre partiel', action: 'Relancer la sentinelle' },
} as const satisfies Readonly<Record<string, { readonly ok: string; readonly anomaly: string; readonly action: string }>>
type CampId = keyof typeof CAMP_TEXTS
/** Identifiants des systèmes du camp, dans l'ordre de `createInitialMissionState`. */
export const CAMP_IDS: readonly string[] = Object.keys(CAMP_TEXTS)

function isKnownCamp(system: CampSystem): system is CampSystem & { readonly id: CampId } {
  return Object.hasOwn(CAMP_TEXTS, system.id)
}

function riskOf(airTempC: number, windKmh: number): RiskLevel {
  if (windKmh >= 36 || airTempC >= 46) return 'critical'
  return airTempC >= 42 ? 'elevated' : 'normal'
}

function skyOf(airTempC: number, windKmh: number): string {
  if (windKmh >= 36) return 'rafales de sable'
  if (airTempC >= 46) return 'chaleur extrême'
  return airTempC >= 42 ? 'chaleur écrasante' : 'ciel dégagé'
}

/**
 * Bornes resserrées pour qu'environ 14 % des jours seulement soient critiques (vent ≥ 36 : 2 valeurs sur 30,
 * air ≥ 46 : 1 sur 13) : un jour critique impose un NO-GO et une journée au camp.
 */
function weatherOf(seed: number, day: number): WeatherState {
  const airTempC = between(roll(seed, day, SALT.air), 34, 46)
  const windKmh = between(roll(seed, day, SALT.wind), 8, 37)
  const humidityPct = between(roll(seed, day, SALT.humidity), 8, 30)
  const groundTempC = airTempC + 20
  const forecastSummary = `Sol ${groundTempC} °C · vent ${windKmh} km/h · humidité ${humidityPct} % · ${skyOf(airTempC, windKmh)}`
  return { airTempC, groundTempC, windKmh, humidityPct, risk: riskOf(airTempC, windKmh), forecastSummary, stormImminent: false }
}

function anomaliesOf(seed: number, day: number): readonly string[] {
  const count = between(roll(seed, day, SALT.anomalyCount), 0, 2)
  const first = pick(CAMP_IDS, roll(seed, day, SALT.anomalyA))
  const second = pick(CAMP_IDS.filter((id) => id !== first), roll(seed, day, SALT.anomalyB))
  return [first, second].slice(0, count)
}

function incidentAt(seed: number, day: number, atPct: PlannedIncident['atPct'], salt: number): PlannedIncident {
  return { atPct, type: pick(INCIDENTS, roll(seed, day, salt)) }
}

function reconOf(seed: number, day: number): readonly PlannedIncident[] {
  if (roll(seed, day, SALT.reconChance) >= 0.5) return []
  return [incidentAt(seed, day, pick(STEPS, roll(seed, day, SALT.reconStep)), SALT.reconType)]
}

/** 1 à 3 paliers distincts et triés : 3 = tous, 2 = tous sauf un, 1 = un seul. */
function raidSteps(count: number, chosen: PlannedIncident['atPct']): readonly PlannedIncident['atPct'][] {
  if (count === 3) return STEPS
  return count === 2 ? STEPS.filter((step) => step !== chosen) : [chosen]
}

function raidOf(seed: number, day: number): readonly PlannedIncident[] {
  const count = between(roll(seed, day, SALT.raidCount), 1, 3)
  const steps = raidSteps(count, pick(STEPS, roll(seed, day, SALT.raidStep)))
  return steps.map((step, index) => incidentAt(seed, day, step, SALT.raidType + index))
}

/** Plan du jour `day` pour la graine `seed` : météo, anomalies du camp, imprévus et découvertes. */
export function planDay(seed: number, day: number): DayPlan {
  return {
    weather: weatherOf(seed, day),
    anomalies: anomaliesOf(seed, day),
    recon: reconOf(seed, day),
    raid: raidOf(seed, day),
    reconFind: { label: pick(FINDS, roll(seed, day, SALT.reconFind)), points: RECON_POINTS },
    raidFind: { label: pick(FINDS, roll(seed, day, SALT.raidFind)), points: RAID_POINTS },
  }
}

function campFor(systems: readonly CampSystem[], anomalies: readonly string[]): readonly CampSystem[] {
  return systems.filter(isKnownCamp).map((system): CampSystem => {
    const texts = CAMP_TEXTS[system.id]
    return anomalies.includes(system.id)
      ? { ...system, status: 'anomaly', detail: texts.anomaly, actionLabel: texts.action }
      : { ...system, status: 'ok', detail: texts.ok, actionLabel: 'Vérifier' }
  })
}

/**
 * Mission neuve du matin du jour `day` : météo et anomalies du plan, paquetage décoché, progression,
 * alertes, homme mort et évacuation remis à zéro. Les appelants fixent ensuite santé, batteries et journal.
 */
export function morningMission(seed: number, day: number, nowIso: string): NamibMissionState {
  const base = createInitialMissionState(nowIso)
  const plan = planDay(seed, day)
  return {
    ...base,
    dayNumber: day,
    weather: plan.weather,
    requirements: computePackRequirements(base.expeditionProfile, plan.weather),
    campSystems: campFor(base.campSystems, plan.anomalies),
    events: [],
  }
}

const WATER_AND_FOOD: readonly string[] = ['water', 'food']

/** Eau et vivres cochés : l'atout de la logistique chaque matin, et le largage du QG. */
export function withWaterAndFood(mission: NamibMissionState): NamibMissionState {
  const physicalItems = mission.physicalItems.map((item) => (WATER_AND_FOOD.includes(item.id) ? { ...item, checked: true } : item))
  return { ...mission, physicalItems }
}

/** Applique l'atout du rôle à la mission du matin. */
export function withRolePerk(mission: NamibMissionState, role: ExpeditionRole): NamibMissionState {
  return role === 'logistician' ? withWaterAndFood(mission) : mission
}

/** Entrée de journal « Jour X/total : … », la seule que le terminal écrit lui-même au réveil. */
export function dayEvent(day: number, totalDays: number, text: string, nowIso: string): NamibMissionState['events'][number] {
  return { id: createEventId('jour'), timestamp: nowIso, source: 'system', severity: 'info', message: `Jour ${day}/${totalDays} : ${text}` }
}

/** Nouvelle partie au jour 1, graine dérivée du compte. */
export function newRun(
  input: { readonly accountId: string; readonly role: ExpeditionRole; readonly totalDays: number },
  nowIso: string,
): RunState {
  const seed = seedOf(input.accountId)
  const mission = withRolePerk(morningMission(seed, 1, nowIso), input.role)
  return {
    version: 1,
    accountId: input.accountId,
    seed,
    role: input.role,
    day: 1,
    totalDays: input.totalDays,
    phase: 'cards',
    mission: { ...mission, events: [dayEvent(1, input.totalDays, 'arrivée au camp de base.', nowIso)] },
    pending: [],
    incident: null,
    outcome: 'none',
    condition: { fatigue: 'fresh', hydration: 'good' },
    hqUsed: { resupply: false, helico: false },
    stats: { daysLived: 0, outingsDone: 0, discoveries: [], incidentsHandled: 0, evacuations: 0, points: 0 },
  }
}
