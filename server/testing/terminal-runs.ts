import type { Account, LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { injectAlert } from '../../src/features/namib-flow/alerts.ts'
import type { AlertType, CardId, NamibMissionState } from '../../src/features/namib-flow/types.ts'
import type { ActiveIncident, Outcome, RunState, RunStats } from '../game/types.ts'
import { requireAccount } from '../terminal/dossiers.ts'
import { RUN_ISO, runFor } from './game.ts'
import { demoState, TEST_NOW } from './terminal.ts'

/** Partie de Léa Martin (`demo-member`, aventurier n°1 de la démo) au jour 1 d'une mission de 7 jours. */
export function leaRun(patch: Partial<RunState> = {}): RunState {
  return { ...runFor('demo-member'), ...patch }
}

/** Le matin, à l'étape voulue, la mission retouchée par `patch`. */
export function cardRun(card: CardId, patch: Partial<NamibMissionState> = {}): RunState {
  const run = leaRun()
  return { ...run, mission: { ...run.mission, currentCard: card, ...patch } }
}

/** Tout est prêt pour partir : appareils chargés, paquetage complet, météo calme. */
export function readyMission(mission: NamibMissionState): Partial<NamibMissionState> {
  return {
    connectedDevices: mission.connectedDevices.map((device) => ({ ...device, batteryPct: 100, status: 'ok' as const })),
    physicalItems: mission.physicalItems.map((item) => ({ ...item, checked: true })),
    weather: { ...mission.weather, risk: 'normal', stormImminent: false },
  }
}

/** Les imprévus qui ont une alerte du site : serpent, tempête, coup de chaleur. */
function alertOf(incident: ActiveIncident | null): AlertType | null {
  const type = incident?.type
  return type === 'snake' || type === 'storm' || type === 'heatstroke' ? type : null
}

/** En sortie à 45 %, avec l'imprévu voulu (et l'alerte du site pour un serpent, une tempête ou un coup de chaleur). */
export function outingRun(incident: ActiveIncident | null = null): RunState {
  const run = cardRun('raid-cockpit', { raidProgressPct: 45 })
  const alert = alertOf(incident)
  const mission = alert === null ? run.mission : injectAlert(run.mission, alert, RUN_ISO)
  return { ...run, phase: 'outing', incident, mission }
}

/** Le soir, après une sortie qui s'est terminée par `outcome`. */
export function eveningRun(outcome: Outcome, patch: Partial<RunState> = {}): RunState {
  return leaRun({ phase: 'day-over', outcome, ...patch })
}

/** Mission terminée, avec le bilan voulu. */
export function finishedRun(stats: Partial<RunStats> = {}): RunState {
  const run = leaRun({ phase: 'mission-over', day: 7 })
  return { ...run, stats: { ...run.stats, ...stats } }
}

/** La démo et `count` dossiers de plus (`extra-0`, `extra-1`…), du même modèle, nommés par `name`. */
export function crowdedState(count: number, name: (index: number) => string): LifecycleState {
  const state = demoState()
  const template = requireAccount(state, 'demo-member')
  const extra = Array.from({ length: count }, (_, index): Account => ({
    ...template,
    id: `extra-${index}`,
    createdAt: TEST_NOW + index * 1000,
    request: { ...template.request, fullName: name(index) },
  }))
  return { ...state, accounts: [...state.accounts, ...extra] }
}
