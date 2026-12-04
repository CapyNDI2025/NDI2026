import { acknowledgeAlert, confirmExplorerAlive } from '../../src/features/namib-flow/alerts.ts'
import { appendMissionEvent } from '../../src/features/namib-flow/logic.ts'
import type { NamibMissionState } from '../../src/features/namib-flow/types.ts'
import { accept, refuse } from './result.ts'
import type { GameResult, RunState } from './types.ts'

/** Interventions du QG sur la partie d'un aventurier, une fois par jour et par type. */
export type HqAction = 'ravitailler' | 'helico'

const SUPPLIED_ITEMS: readonly string[] = ['water', 'food']

function hqEvent(mission: NamibMissionState, message: string, nowIso: string): NamibMissionState {
  return { ...mission, events: appendMissionEvent(mission.events, 'hq', 'success', message, nowIso), updatedAt: nowIso }
}

/** Largage : batteries pleines, eau et vivres cochés. */
function resupply(run: RunState, nowIso: string): GameResult {
  if (run.hqUsed.resupply) return refuse(run, 'Ravitaillement déjà largué aujourd’hui.')
  const { mission } = run
  const supplied = {
    ...mission,
    connectedDevices: mission.connectedDevices.map((device) => ({ ...device, batteryPct: 100, status: 'ok' as const })),
    physicalItems: mission.physicalItems.map((item) => (SUPPLIED_ITEMS.includes(item.id) ? { ...item, checked: true } : item)),
  }
  const next = { ...run, mission: hqEvent(supplied, 'Largage du QG reçu : batteries pleines, eau et vivres.', nowIso), hqUsed: { ...run.hqUsed, resupply: true } }
  return accept(next, 'Largage du QG reçu.')
}

/** Hélicoptère : l'imprévu en cours s'arrête et la sortie se termine par un sauvetage. */
function helico(run: RunState, nowIso: string): GameResult {
  if (run.hqUsed.helico) return refuse(run, 'Hélicoptère déjà engagé aujourd’hui.')
  if (run.incident === null) return refuse(run, 'Aucun imprévu en cours : l’hélicoptère reste au sol.')
  const calm = acknowledgeAlert(run.mission, nowIso)
  const alive = calm.deadMan.active ? confirmExplorerAlive(calm, nowIso) : calm
  const mission = hqEvent(alive, 'Hélicoptère du QG : aventurier récupéré.', nowIso)
  return accept(
    { ...run, mission, incident: null, outcome: 'rescued', phase: 'day-over', hqUsed: { ...run.hqUsed, helico: true } },
    'Hélicoptère du QG : aventurier récupéré.',
  )
}

export function applyHqAction(run: RunState, action: HqAction, nowIso: string): GameResult {
  if (run.phase === 'mission-over') return refuse(run, 'Mission terminée : le QG n’intervient plus.')
  return action === 'ravitailler' ? resupply(run, nowIso) : helico(run, nowIso)
}
