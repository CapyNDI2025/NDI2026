import type { ConnectedDevice } from '../../src/features/namib-flow/types.ts'
import { LOW_BATTERY } from './cards.ts'
import { dayEvent, morningMission, newRun, withRolePerk } from './day.ts'
import { FATIGUE_LABELS, HYDRATION_LABELS } from './labels.ts'
import type { RunState } from './types.ts'

const RAID_DAYS = 4
const KEPT_EVENTS = 8
const DRAIN = 15
const LOGISTICIAN_DRAIN = 7
const MIN_BATTERY = 5

const RESTED: RunState['condition'] = { fatigue: 'fresh', hydration: 'good' }
const WORN: RunState['condition'] = { fatigue: 'tired', hydration: 'moderate' }
const BROKEN: RunState['condition'] = { fatigue: 'exhausted', hydration: 'low' }

function raidDone(run: RunState): boolean {
  return run.mission.expeditionProfile === 'raid-4d' && ['success', 'evacuated', 'rescued'].includes(run.outcome)
}

/** État au réveil selon la sortie de la veille (report et reconnaissance réussie reposent). */
function outcomeCondition(run: RunState): RunState['condition'] {
  if (run.outcome === 'evacuated') return BROKEN
  if (run.outcome === 'rescued') return WORN
  return run.outcome === 'success' && run.mission.expeditionProfile === 'raid-4d' ? WORN : RESTED
}

/** La médecine n'est jamais épuisée au réveil : plafonnée à « fatigué ». */
function wakeCondition(run: RunState): RunState['condition'] {
  const condition = outcomeCondition(run)
  return run.role === 'medic' && condition.fatigue === 'exhausted' ? { ...condition, fatigue: 'tired' } : condition
}

/** Les batteries baissent la nuit (moitié moins pour la logistique), jamais sous 5 %. */
function drain(devices: readonly ConnectedDevice[], run: RunState): readonly ConnectedDevice[] {
  const loss = run.role === 'logistician' ? LOGISTICIAN_DRAIN : DRAIN
  return devices.map((device): ConnectedDevice => {
    const batteryPct = Math.max(MIN_BATTERY, device.batteryPct - loss)
    return { ...device, batteryPct, status: batteryPct < LOW_BATTERY ? 'anomaly' : 'ok' }
  })
}

/**
 * `dormir` : jour suivant (4 après un raid), ou fin de mission une fois le dernier jour passé.
 * Les jours vécus s'arrêtent avec la mission : un raid lancé à 1 à 3 jours de la fin n'en compte que le reste.
 */
export function sleep(run: RunState, nowIso: string): RunState {
  const added = raidDone(run) ? RAID_DAYS : 1
  const lived = Math.min(added, run.totalDays - run.day + 1)
  const reset = {
    stats: { ...run.stats, daysLived: run.stats.daysLived + lived },
    hqUsed: { resupply: false, helico: false },
    outcome: 'none',
    pending: [],
    incident: null,
  } as const satisfies Partial<RunState>
  if (run.day + added > run.totalDays) return { ...run, ...reset, day: run.totalDays, phase: 'mission-over' }
  const day = run.day + added
  const condition = wakeCondition(run)
  const morning = withRolePerk(morningMission(run.seed, day, nowIso), run.role)
  const wake = `réveil au camp (${FATIGUE_LABELS[condition.fatigue]}, hydratation ${HYDRATION_LABELS[condition.hydration]}).`
  const mission = {
    ...morning,
    health: { ...morning.health, ...condition, confirmed: false },
    connectedDevices: drain(run.mission.connectedDevices, run),
    events: [dayEvent(day, run.totalDays, wake, nowIso), ...run.mission.events.slice(0, KEPT_EVENTS)],
  }
  return { ...run, ...reset, day, phase: 'cards', mission, condition }
}

/** `recommencer` : nouvelle partie au jour 1, même aventurier et même durée de mission. */
export function restart(run: RunState, nowIso: string): RunState {
  return newRun({ accountId: run.accountId, role: run.role, totalDays: run.totalDays }, nowIso)
}
