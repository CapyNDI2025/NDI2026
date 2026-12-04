import {
  acknowledgeAlert,
  confirmExplorerAlive,
  injectAlert,
  injectCriticalBattery,
  startDeadManSwitch,
  triggerEvacuation,
} from '../../src/features/namib-flow/alerts.ts'
import { advanceRaidStep, appendMissionEvent, restoreConnectedDevice } from '../../src/features/namib-flow/logic.ts'
import type { EvacuationDestination, NamibMissionState } from '../../src/features/namib-flow/types.ts'
import { planDay } from './day.ts'
import { INCIDENT_LABELS } from './labels.ts'
import { pick, roll } from './random.ts'
import { accept, refuse } from './result.ts'
import type { ActiveIncident, GameAction, GameResult, IncidentType, PlannedIncident, RunState } from './types.ts'

const BATTERY_SALT = 7
const MAX_MISTAKES = 2
/** Seuls les derniers libellés sont gardés (les points sont déjà cumulés) : la ligne en base reste petite. */
const KEPT_DISCOVERIES = 10
type BatteryDevice = NonNullable<ActiveIncident['device']>
const BATTERY_DEVICES: readonly BatteryDevice[] = ['radio', 'qrx16']

/** La seule commande qui règle l'imprévu (en plus de `evacuer`) ; seule une batterie critique désigne un appareil. */
export function replyForm(incident: ActiveIncident): string {
  if (incident.device !== null) return `action=recharger&appareil=${incident.device}`
  return incident.type === 'deadman' ? 'action=vivant' : 'action=acquitter'
}

function isReply(incident: ActiveIncident, action: GameAction): boolean {
  if (incident.device !== null) return action.kind === 'recharger' && action.device === incident.device
  return action.kind === (incident.type === 'deadman' ? 'vivant' : 'acquitter')
}

/** Applique la bonne réponse ; la batterie de secours coûte un palier de progression. */
function resolve(mission: NamibMissionState, incident: ActiveIncident, nowIso: string): NamibMissionState {
  if (incident.type === 'deadman') return confirmExplorerAlive(mission, nowIso)
  if (incident.device === null) return acknowledgeAlert(mission, nowIso)
  const restored = restoreConnectedDevice(mission, incident.device, nowIso)
  return { ...restored, raidProgressPct: Math.max(20, restored.raidProgressPct - 25) }
}

/** Fin de sortie par évacuation : l'alerte et l'homme mort s'effacent, QrX16 ramène l'aventurier. */
function evacuate(run: RunState, to: EvacuationDestination, nowIso: string): RunState {
  const evacuated = triggerEvacuation(run.mission, to, nowIso)
  const mission = { ...evacuated, activeAlert: null, deadMan: { ...evacuated.deadMan, active: false } }
  const stats = { ...run.stats, evacuations: run.stats.evacuations + 1 }
  return { ...run, mission, incident: null, phase: 'day-over', outcome: 'evacuated', stats }
}

function mistake(run: RunState, incident: ActiveIncident, nowIso: string): GameResult {
  const label = INCIDENT_LABELS[incident.type]
  if (run.role === 'medic' && incident.type === 'heatstroke' && incident.graceUsed !== true) {
    const forgiven = { ...run, incident: { ...incident, graceUsed: true } }
    return refuse(forgiven, `Mauvais réflexe (imprévu : ${label}), rattrapé par ton œil de médecin. Commande : ${replyForm(incident)}`)
  }
  const mistakes = incident.mistakes + 1
  if (mistakes >= MAX_MISTAKES) return refuse(evacuate(run, 'camp', nowIso), 'QrX16 a déclenché l’évacuation (SOS).')
  const next = { ...run, incident: { ...incident, mistakes } }
  return refuse(next, `Mauvaise réponse (imprévu : ${label}) : erreur ${mistakes}/${MAX_MISTAKES}. Commande : ${replyForm(incident)}`)
}

function answer(run: RunState, incident: ActiveIncident, action: GameAction, nowIso: string): GameResult {
  if (!isReply(incident, action)) return mistake(run, incident, nowIso)
  const stats = { ...run.stats, incidentsHandled: run.stats.incidentsHandled + 1 }
  const mission = resolve(run.mission, incident, nowIso)
  return accept({ ...run, mission, incident: null, stats }, `Imprévu maîtrisé : ${INCIDENT_LABELS[incident.type]}.`)
}

function inject(mission: NamibMissionState, type: IncidentType, device: BatteryDevice, nowIso: string): NamibMissionState {
  if (type === 'deadman') return startDeadManSwitch(mission, nowIso)
  if (type === 'battery') return injectCriticalBattery(mission, device, nowIso)
  return injectAlert(mission, type, nowIso)
}

function trigger(run: RunState, mission: NamibMissionState, planned: PlannedIncident, nowIso: string): GameResult {
  const device = pick(BATTERY_DEVICES, roll(run.seed, run.day, BATTERY_SALT))
  const incident: ActiveIncident = { type: planned.type, mistakes: 0, device: planned.type === 'battery' ? device : null }
  const pending = run.pending.filter((candidate) => candidate !== planned)
  const message = `Imprévu à ${mission.raidProgressPct} % : ${INCIDENT_LABELS[planned.type]} ! Commande : ${replyForm(incident)}`
  return accept({ ...run, mission: inject(mission, planned.type, device, nowIso), pending, incident }, message)
}

/** Sortie menée à 100 % : la découverte du jour, points doublés pour la science. */
function succeed(run: RunState, mission: NamibMissionState, nowIso: string): GameResult {
  const plan = planDay(run.seed, run.day)
  const find = mission.expeditionProfile === 'raid-4d' ? plan.raidFind : plan.reconFind
  const points = find.points * (run.role === 'scientist' ? 2 : 1)
  const text = `Découverte : ${find.label} (+${points} points).`
  const stats = {
    ...run.stats,
    outingsDone: run.stats.outingsDone + 1,
    discoveries: [...run.stats.discoveries, find.label].slice(-KEPT_DISCOVERIES),
    points: run.stats.points + points,
  }
  const events = appendMissionEvent(mission.events, 'explorer', 'success', text, nowIso)
  return accept({ ...run, mission: { ...mission, events }, phase: 'day-over', outcome: 'success', stats }, `Sortie réussie ! ${text}`)
}

/** Un palier (deux pour l'exploration en raid), puis le premier imprévu atteint, ou la réussite à 100 %. */
function advance(run: RunState, nowIso: string): GameResult {
  const double = run.role === 'explorer' && run.mission.expeditionProfile === 'raid-4d'
  const once = advanceRaidStep(run.mission, nowIso)
  const mission = double ? advanceRaidStep(once, nowIso) : once
  const planned = run.pending.find((candidate) => candidate.atPct <= mission.raidProgressPct)
  if (planned) return trigger(run, mission, planned, nowIso)
  if (mission.raidProgressPct >= 100) return succeed(run, mission, nowIso)
  return accept({ ...run, mission }, `Progression : ${mission.raidProgressPct} %.`)
}

/** Action pendant la sortie (`run.phase === 'outing'`). */
export function applyOutingAction(run: RunState, action: GameAction, nowIso: string): GameResult {
  if (action.kind === 'evacuer') {
    return accept(evacuate(run, action.to, nowIso), 'Évacuation engagée : QrX16 te ramène.')
  }
  if (run.incident) return answer(run, run.incident, action, nowIso)
  if (action.kind === 'avancer') return advance(run, nowIso)
  return refuse(run, 'Pas maintenant : sortie en cours. Commande : action=avancer')
}
