import type { ExpeditionRole } from '../../src/features/account-lifecycle/types.ts'
import type { ExpeditionProfileId, NamibMissionState, WeatherState } from '../../src/features/namib-flow/types.ts'
import { newRun } from '../game/day.ts'
import { applyHqAction, type HqAction } from '../game/hq.ts'
import { type ActionHint, applyGameAction, availableActions, parseGameAction } from '../game/play.ts'
import type { GameResult, PlannedIncident, RunState, RunStats } from '../game/types.ts'

/** Instant figé des tests des règles du jeu : chaque action est datée pareil, seuls les identifiants varient. */
export const GAME_NOW = '2026-12-04T08:00:00.000Z'

/** Bilan d'une partie qui n'a encore rien fait. */
export const NO_STATS: RunStats = { daysLived: 0, outingsDone: 0, discoveries: [], incidentsHandled: 0, evacuations: 0, points: 0 }

/** Partie neuve au jour 1. */
export function startRun(role: ExpeditionRole = 'explorer', totalDays = 7, accountId = 'acc-1'): RunState {
  return newRun({ accountId, role, totalDays }, GAME_NOW)
}

export function withMission(run: RunState, patch: Partial<NamibMissionState>): RunState {
  return { ...run, mission: { ...run.mission, ...patch } }
}

/** Météo clémente : ni chaleur, ni vent, ni humidité basse. */
export const CALM_WEATHER: WeatherState = {
  airTempC: 36, groundTempC: 56, windKmh: 12, humidityPct: 20, risk: 'normal', forecastSummary: 'Ciel dégagé', stormImminent: false,
}

/** Journée calme au bilan santé : météo clémente et camp sans anomalie. */
export function calmRun(role: ExpeditionRole = 'explorer'): RunState {
  const run = startRun(role)
  const campSystems = run.mission.campSystems.map((system) => ({ ...system, status: 'ok' as const }))
  return withMission(run, { weather: CALM_WEATHER, campSystems })
}

/** Sortie qui vient de partir (20 %), avec les imprévus voulus. */
export function outingRun(role: ExpeditionRole, profile: ExpeditionProfileId, pending: readonly PlannedIncident[]): RunState {
  const run = withMission(startRun(role), { currentCard: 'raid-cockpit', expeditionProfile: profile, raidProgressPct: 20 })
  return { ...run, phase: 'outing', pending }
}

/** Analyse puis joue une commande `curl -d` ; une commande illisible fait échouer le test. */
export function act(run: RunState, form: string): GameResult {
  const action = parseGameAction(new URLSearchParams(form))
  if ('error' in action) throw new Error(`Commande illisible : ${form} (${action.error})`)
  return applyGameAction(run, action, GAME_NOW)
}

/** Joue les commandes à la suite, refus compris (une erreur pendant un imprévu change la partie). */
export function actAll(run: RunState, forms: readonly string[]): GameResult {
  return forms.reduce<GameResult>((result, form) => act(result.run, form), { run, accepted: true, message: '' })
}

/** La partie sans ses identifiants aléatoires (journal, alerte), pour comparer deux déroulés. */
export function stable(run: RunState): RunState {
  const { mission } = run
  const events = mission.events.map((event) => ({ ...event, id: '' }))
  const activeAlert = mission.activeAlert && { ...mission.activeAlert, id: '' }
  return { ...run, mission: { ...mission, events, activeAlert } }
}

/** Coup d'un conducteur automatique : une commande de joueur ou une intervention du QG. */
type Move = { readonly form: string } | { readonly hq: HqAction }
export type Driver = (run: RunState, hints: readonly ActionHint[]) => Move

function firstForm(hints: readonly ActionHint[]): string {
  const [hint] = hints
  if (hint === undefined) throw new Error('Aucune commande proposée')
  return hint.form
}

/** Suit toujours la première commande proposée. */
export const firstHint: Driver = (_run, hints) => ({ form: firstForm(hints) })

/** Choisit le raid dès qu'il est proposé, sinon la première commande. */
export const preferRaid: Driver = (_run, hints) => ({
  form: hints.some((hint) => hint.form === 'action=sortie&profil=raid') ? 'action=sortie&profil=raid' : firstForm(hints),
})

/** Raid, mais se trompe à chaque imprévu (avance au lieu de répondre) : QrX16 finit par évacuer. */
export const clumsy: Driver = (run, hints) => (run.incident ? { form: 'action=avancer' } : preferRaid(run, hints))

/** Raid, et appelle l'hélicoptère du QG dès qu'un imprévu survient (s'il est encore libre). */
export const rescued: Driver = (run, hints) => (run.incident && !run.hqUsed.helico ? { hq: 'helico' } : preferRaid(run, hints))

function playMove(run: RunState, move: Move): GameResult {
  return 'form' in move ? act(run, move.form) : applyHqAction(run, move.hq, GAME_NOW)
}

/** Joue jusqu'à la fin de mission et renvoie chaque état traversé ; échoue au-delà de `maxSteps` coups. */
export function autoplay(start: RunState, driver: Driver, maxSteps = 60 * start.totalDays): readonly RunState[] {
  const states = [start]
  let run = start
  while (run.phase !== 'mission-over') {
    if (states.length > maxSteps) throw new Error(`Partie sans fin : jour ${run.day}, ${run.phase}, ${run.mission.currentCard}`)
    run = playMove(run, driver(run, availableActions(run))).run
    states.push(run)
  }
  return states
}
