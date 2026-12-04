import { acknowledgeAlert } from '../../src/features/namib-flow/alerts.ts'
import { CARD_TITLES, EXPEDITION_PROFILES } from '../../src/features/namib-flow/defaults.ts'
import {
  applyHealthUpdate,
  canValidateCurrentCard,
  continueToNextCard,
  postponeExpedition,
  resolveCampSystem,
  restoreConnectedDevice,
  selectExpeditionProfile,
  togglePhysicalItem,
  validateCurrentCard,
} from '../../src/features/namib-flow/logic.ts'
import type { CardId, ConnectedDevice, FatigueLevel, HydrationLevel, NamibMissionState } from '../../src/features/namib-flow/types.ts'
import { planDay } from './day.ts'
import { FATIGUE_LABELS, HYDRATION_LABELS } from './labels.ts'
import { accept, refuse } from './result.ts'
import type { ActionKind, ActionMap, GameAction, GameResult, RunState } from './types.ts'

type Handler<K extends ActionKind> = (run: RunState, action: ActionMap[K], nowIso: string) => GameResult

const FATIGUE_ORDER: readonly FatigueLevel[] = ['fresh', 'tired', 'exhausted']
const HYDRATION_ORDER: readonly HydrationLevel[] = ['good', 'moderate', 'low']
const PACK_CHECK = 'pack-check' satisfies CardId
/** Sous ce niveau (en %), une batterie est faible : à recharger avant de partir. */
export const LOW_BATTERY = 25

/** Appareil à recharger avant le départ : batterie faible ou en anomalie. */
export function needsRecharge(device: ConnectedDevice): boolean {
  return device.batteryPct < LOW_BATTERY || device.status === 'anomaly'
}

function notNow(run: RunState): GameResult {
  return refuse(run, `Pas maintenant : ${CARD_TITLES[run.mission.currentCard]}.`)
}

function at(run: RunState, card: CardId): boolean {
  return run.mission.currentCard === card
}

function withMission(run: RunState, mission: NamibMissionState): RunState {
  return { ...run, mission }
}

/** Le bilan est libre, mais jamais meilleur que l'état réel hérité de la veille. */
const sante: Handler<'sante'> = (run, action, nowIso) => {
  if (!at(run, 'health-check')) return notNow(run)
  const { fatigue, hydration } = run.condition
  const better = FATIGUE_ORDER.indexOf(action.fatigue) < FATIGUE_ORDER.indexOf(fatigue)
    || HYDRATION_ORDER.indexOf(action.hydration) < HYDRATION_ORDER.indexOf(hydration)
  if (better) return refuse(run, `QrX16 mesure plutôt : ${FATIGUE_LABELS[fatigue]}, hydratation ${HYDRATION_LABELS[hydration]}.`)
  const mission = applyHealthUpdate(run.mission, { fatigue: action.fatigue, hydration: action.hydration }, nowIso)
  const alert = mission.activeAlert !== null && run.mission.activeAlert === null ? ` Alerte : ${mission.activeAlert.title}.` : ''
  return accept(withMission(run, mission), `Bilan santé enregistré.${alert}`)
}

const acquitter: Handler<'acquitter'> = (run, _action, nowIso) => {
  const alert = run.mission.activeAlert
  if (alert === null) return refuse(run, 'Aucune alerte en cours.')
  return accept(withMission(run, acknowledgeAlert(run.mission, nowIso)), `Alerte acquittée : ${alert.title}.`)
}

/** Le paquetage ne bloque que sur une batterie faible (d'abord) ou un objet décoché. */
function packHint(mission: NamibMissionState): string {
  const low = mission.connectedDevices.find(needsRecharge)
  return low ? `action=recharger&appareil=${low.id}` : 'action=cocher&objet=tout'
}

/** Commande qui lève le blocage de l'étape en cours, ajoutée au motif du refus. */
function unblockHint(mission: NamibMissionState): string {
  const anomaly = mission.campSystems.find((system) => system.status === 'anomaly')
  if (mission.currentCard === 'camp-maintenance' && anomaly) return `action=reparer&systeme=${anomaly.id}`
  return mission.currentCard === PACK_CHECK ? packHint(mission) : 'action=reporter'
}

/** `valider` regroupe `validateCurrentCard` et `continueToNextCard` ; après le GO commence la sortie. */
const valider: Handler<'valider'> = (run, _action, nowIso) => {
  const { mission } = run
  if (mission.activeAlert) return refuse(run, `Alerte en cours : ${mission.activeAlert.title}. Commande : action=acquitter`)
  const { blocker } = canValidateCurrentCard(mission)
  if (blocker !== null) return refuse(run, `${blocker} Commande : ${unblockHint(mission)}`)
  const next = continueToNextCard(validateCurrentCard(mission, nowIso), nowIso)
  if (next.currentCard !== 'raid-cockpit') {
    return accept(withMission(run, next), `Étape validée. Suite : ${CARD_TITLES[next.currentCard]}.`)
  }
  const plan = planDay(run.seed, run.day)
  const pending = next.expeditionProfile === 'raid-4d' ? plan.raid : plan.recon
  return accept(
    { ...run, mission: next, phase: 'outing', pending },
    `GO : départ en ${EXPEDITION_PROFILES[next.expeditionProfile].label}.`,
  )
}

const reparer: Handler<'reparer'> = (run, action, nowIso) => {
  const system = run.mission.campSystems.find((candidate) => candidate.id === action.system)
  if (!system) {
    const ids = run.mission.campSystems.map((candidate) => candidate.id).join(', ')
    return refuse(run, `Système inconnu : ${action.system}. Systèmes : ${ids}.`)
  }
  if (system.status === 'ok') return refuse(run, `${system.label} : déjà nominal.`)
  return accept(withMission(run, resolveCampSystem(run.mission, system.id, nowIso)), `${system.label} : réparé.`)
}

const sortie: Handler<'sortie'> = (run, action, nowIso) => {
  if (!at(run, 'expedition-select')) return notNow(run)
  const mission = selectExpeditionProfile(run.mission, action.profile, nowIso)
  return accept(withMission(run, mission), `Sortie choisie : ${EXPEDITION_PROFILES[action.profile].label}.`)
}

function checkAll(run: RunState, nowIso: string): GameResult {
  const unchecked = run.mission.physicalItems.filter((item) => !item.checked)
  if (unchecked.length === 0) return refuse(run, 'Tout le paquetage est déjà coché.')
  const mission = unchecked.reduce((state, item) => togglePhysicalItem(state, item.id, nowIso), run.mission)
  return accept(withMission(run, mission), `Paquetage coché : ${unchecked.length} objet(s).`)
}

/** `tout` coche ce qui manque ; un objet nommé bascule (cocher, puis décocher en cas d'erreur). */
const cocher: Handler<'cocher'> = (run, action, nowIso) => {
  if (!at(run, PACK_CHECK)) return notNow(run)
  if (action.item === 'tout') return checkAll(run, nowIso)
  const item = run.mission.physicalItems.find((candidate) => candidate.id === action.item)
  if (!item) return refuse(run, `Objet inconnu : ${action.item}.`)
  const mission = togglePhysicalItem(run.mission, item.id, nowIso)
  return accept(withMission(run, mission), `${item.label} : ${item.checked ? 'décoché' : 'coché'}.`)
}

/** Batterie de secours (85 %), seulement pour un appareil faible : elle ferait baisser une batterie pleine. */
const recharger: Handler<'recharger'> = (run, action, nowIso) => {
  if (!at(run, PACK_CHECK)) return notNow(run)
  const targets = run.mission.connectedDevices.filter((candidate) => candidate.id === action.device)
  const healthy = targets.find((device) => !needsRecharge(device))
  if (healthy) return refuse(run, `${healthy.label} : batterie suffisante (${healthy.batteryPct} %).`)
  const label = targets.map((device) => device.label).join('')
  return accept(withMission(run, restoreConnectedDevice(run.mission, action.device, nowIso)), `${label} : batterie de secours à 85 %.`)
}

const reporter: Handler<'reporter'> = (run, _action, nowIso) => {
  if (!at(run, 'go-no-go')) return notNow(run)
  const mission = postponeExpedition(run.mission, nowIso)
  return accept({ ...run, mission, phase: 'day-over', outcome: 'postponed' }, 'Sortie reportée : journée au camp.')
}

const HANDLERS: { readonly [K in ActionKind]?: Handler<K> } = {
  sante, acquitter, valider, reparer, sortie, cocher, recharger, reporter,
}

function dispatch<K extends ActionKind>(kind: K, run: RunState, action: ActionMap[K], nowIso: string): GameResult {
  const handler: Handler<K> | undefined = HANDLERS[kind]
  return handler ? handler(run, action, nowIso) : notNow(run)
}

/** Une des six étapes du matin (`run.phase === 'cards'`). */
export function applyCardAction(run: RunState, action: GameAction, nowIso: string): GameResult {
  return dispatch(action.kind, run, action, nowIso)
}
