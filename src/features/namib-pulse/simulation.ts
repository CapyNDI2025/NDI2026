import { CROSSING_TICKS, JOURNEY_STEPS, createInitialPulseState, createPulseEventId } from './defaults.ts'
import { isMissingEssential, isPackReady } from './pack.ts'
import { ambientTempC, pulseVariability } from './sensors.ts'
import type {
  BreachScenario,
  EnvHazard,
  ExpeditionMode,
  JourneyStepId,
  MascotMood,
  NamibPulseState,
  PulseAlert,
  PulseEvent,
  WatchTelemetry,
} from './types.ts'
import { ALERT_THRESHOLDS } from './vitals.ts'

const MAX_EVENTS = 25

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function addEvent(events: readonly PulseEvent[], severity: PulseEvent['severity'], message: string, timestamp: string): readonly PulseEvent[] {
  return [{ id: createPulseEventId('p'), timestamp, severity, message }, ...events].slice(0, MAX_EVENTS)
}

function makeAlert(kind: BreachScenario | EnvHazard, title: string, instruction: string): PulseAlert {
  return { id: createPulseEventId('al'), kind, title, instruction }
}

/** Steps that make the explorer sweat: heart rate rises and gauges drain faster. */
const EFFORT_STEPS: ReadonlySet<JourneyStepId> = new Set<JourneyStepId>(['dune-stress', 'thirst-hunger', 'desert-nav'])

function isEffort(state: NamibPulseState): boolean {
  return state.activeStep !== null && EFFORT_STEPS.has(state.activeStep)
}

function stepTitle(stepId: JourneyStepId | null): string {
  return JOURNEY_STEPS.find((step) => step.id === stepId)?.title ?? 'étape'
}

/** Pulse a racing heart settles around until Léa breathes, as in the « Pouls qui s’emballe » simulation. */
const RACING_BPM = 144

/** One second of a pulse drawn back towards `target`, with its natural variability on top. */
function settle(cur: number, target: number, variability: number): number {
  return Math.round(cur + (target - cur) * 0.15 + variability)
}

function nextBpm(state: NamibPulseState, tickCount: number): number {
  const cur = state.watch.bpm
  const variability = pulseVariability(tickCount)
  if (state.recovery.breathing) {
    return cur > 78 ? Math.max(78, Math.round(cur - 7)) : Math.round(76 + variability)
  }
  if (cur > ALERT_THRESHOLDS.bpm) {
    return clamp(settle(cur, RACING_BPM, variability), ALERT_THRESHOLDS.bpm + 2, 165)
  }
  return clamp(settle(cur, isEffort(state) ? 102 : 75, variability), 58, 175)
}

function nextWatchValues(state: NamibPulseState, tickCount: number, nowIso: string): WatchTelemetry {
  const inEffort = isEffort(state)
  const bpm = nextBpm(state, tickCount)
  const hydrationPct =
    state.recovery.drinkingSec > 0
      ? clamp(Number((state.watch.hydrationPct + 11).toFixed(1)), 0, 98)
      : clamp(Number((state.watch.hydrationPct - (inEffort ? 0.35 : 0.18)).toFixed(1)), 5, 100)
  const energyPct =
    state.recovery.eatingSec > 0
      ? clamp(Number((state.watch.energyPct + 12).toFixed(1)), 0, 98)
      : clamp(Number((state.watch.energyPct - (inEffort ? 0.25 : 0.12)).toFixed(1)), 5, 100)
  const vigilancePct = state.deadMan.active ? 25 : clamp(Math.round(state.watch.vigilancePct + (state.recovery.breathing ? 3 : 0)), 40, 99)
  return { ...state.watch, bpm, hydrationPct, energyPct, vigilancePct, ambientTempC: ambientTempC(nowIso, state.dayNumber) }
}

function isAlertResolved(alert: PulseAlert, watch: WatchTelemetry): boolean {
  if (alert.kind === 'stress') return watch.bpm < 100
  if (alert.kind === 'thirst') return watch.hydrationPct >= 50
  if (alert.kind === 'hunger') return watch.energyPct >= 45
  return false
}

function detectNewBreach(watch: WatchTelemetry, nowIso: string, events: readonly PulseEvent[]): {
  readonly alert: PulseAlert | null
  readonly events: readonly PulseEvent[]
} {
  if (watch.bpm > ALERT_THRESHOLDS.bpm) {
    return {
      alert: makeAlert('stress', `Pouls critique (> ${ALERT_THRESHOLDS.bpm} BPM)`, 'Activez la respiration guidée pour redescendre sous 100 BPM.'),
      events: addEvent(events, 'critical', `Seuil BPM franchi (${watch.bpm} BPM) — Alerte QG.`, nowIso),
    }
  }
  if (watch.hydrationPct < ALERT_THRESHOLDS.hydrationPct) {
    return {
      alert: makeAlert('thirst', `Hydratation critique (< ${ALERT_THRESHOLDS.hydrationPct} %)`, 'Buvez 500 ml immédiatement pour remonter dans le vert.'),
      events: addEvent(events, 'critical', `Déshydratation détectée (${watch.hydrationPct} %).`, nowIso),
    }
  }
  if (watch.energyPct < ALERT_THRESHOLDS.energyPct) {
    return {
      alert: makeAlert('hunger', `Énergie critique (< ${ALERT_THRESHOLDS.energyPct} %)`, 'Prenez une ration énergétique avant de poursuivre.'),
      events: addEvent(events, 'critical', `Hypoglycémie détectée (${watch.energyPct} %).`, nowIso),
    }
  }
  return { alert: null, events }
}

function evaluateAutoAlert(state: NamibPulseState, watch: WatchTelemetry, nowIso: string): {
  readonly alert: PulseAlert | null
  readonly events: readonly PulseEvent[]
} {
  if (state.activeAlert) {
    return isAlertResolved(state.activeAlert, watch)
      ? { alert: null, events: addEvent(state.events, 'success', 'Constante revenue dans le vert.', nowIso) }
      : { alert: state.activeAlert, events: state.events }
  }
  return detectNewBreach(watch, nowIso, state.events)
}

/** Advances the 1 Hz NamibPulse X1 simulation: seeded pulse variability, Namib day-night air, recovery curves and threshold checks. */
export function tickWatchSimulation(state: NamibPulseState, nowIso: string): NamibPulseState {
  const tickCount = state.tickCount + 1
  const watch = nextWatchValues(state, tickCount, nowIso)
  const drinkingSec = Math.max(0, state.recovery.drinkingSec - 1)
  const eatingSec = Math.max(0, state.recovery.eatingSec - 1)
  const breathing = state.recovery.breathing && watch.bpm > 84
  const stats = {
    ...state.stats,
    peakBpm: Math.max(state.stats.peakBpm, watch.bpm),
    waterConsumedMl: state.stats.waterConsumedMl + (state.recovery.drinkingSec > 0 ? 125 : 0),
  }
  const { alert, events: alertEvents } = evaluateAutoAlert(state, watch, nowIso)
  const nextSec = state.deadMan.active && !state.deadMan.sosDispatched ? Math.max(0, state.deadMan.secondsRemaining - 1) : state.deadMan.secondsRemaining
  const sosNow = state.deadMan.active && !state.deadMan.sosDispatched && nextSec === 0
  return {
    ...state,
    tickCount,
    watch,
    recovery: { breathing, drinkingSec, eatingSec },
    activeAlert: alert,
    deadMan: { ...state.deadMan, secondsRemaining: nextSec, sosDispatched: state.deadMan.sosDispatched || sosNow },
    stats,
    events: sosNow ? addEvent(alertEvents, 'critical', `SOS TRANSMIS AU QG (${state.gpsCoords}).`, nowIso) : alertEvents,
    updatedAt: nowIso,
  }
}

/** Opens the active Duolingo node and triggers step-specific biometric stress or thirst scenarios. */
export function openJourneyStep(state: NamibPulseState, stepId: JourneyStepId, nowIso: string): NamibPulseState {
  if (stepId === 'dune-stress') {
    const watch = { ...state.watch, bpm: 142 }
    return {
      ...state,
      activeStep: stepId,
      watch,
      stats: { ...state.stats, peakBpm: Math.max(state.stats.peakBpm, 142) },
      activeAlert: makeAlert('stress', 'Rythme cardiaque critique', 'Faites redescendre votre pouls sous 100 BPM pour continuer.'),
      feedback: null,
      events: addEvent(state.events, 'warning', 'Dune Est : pic à 142 BPM détecté par NamibPulse X1.', nowIso),
      updatedAt: nowIso,
    }
  }
  if (stepId === 'thirst-hunger') {
    const watch = { ...state.watch, hydrationPct: 24, energyPct: 22 }
    return {
      ...state,
      activeStep: stepId,
      watch,
      activeAlert: makeAlert('thirst', 'Hydratation & Énergie critiques', 'Buvez 500 ml et prenez une ration pour remonter dans le vert.'),
      feedback: null,
      events: addEvent(state.events, 'warning', 'Cagnard : eau 24 % et énergie 22 % sur NamibPulse X1.', nowIso),
      updatedAt: nowIso,
    }
  }
  return { ...state, activeStep: stepId, feedback: null, updatedAt: nowIso }
}

/** Closes the active step sheet back to the S-curve journey path. */
export function closeJourneyStep(state: NamibPulseState, nowIso: string): NamibPulseState {
  return { ...state, activeStep: null, feedback: null, updatedAt: nowIso }
}

/** Toggles a physical camp task checkbox. */
export function toggleCampTask(state: NamibPulseState, id: string, nowIso: string): NamibPulseState {
  return { ...state, campTasks: state.campTasks.map((t) => (t.id === id ? { ...t, checked: !t.checked } : t)), feedback: null, updatedAt: nowIso }
}

/** Selects the expedition profile on step 2. */
export function selectExpeditionMode(state: NamibPulseState, mode: ExpeditionMode, nowIso: string): NamibPulseState {
  return { ...state, expeditionMode: mode, feedback: null, updatedAt: nowIso }
}

/** Toggles a physical pack item checkbox. */
export function togglePackItem(state: NamibPulseState, id: string, nowIso: string): NamibPulseState {
  return { ...state, packItems: state.packItems.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i)), feedback: null, updatedAt: nowIso }
}

/** Toggles guided breathing recovery to calm elevated heart rate. */
export function setBreathing(state: NamibPulseState, breathing: boolean, nowIso: string): NamibPulseState {
  return { ...state, recovery: { ...state.recovery, breathing }, updatedAt: nowIso }
}

/** Starts a 4-second progressive hydration recovery sequence (500 ml). */
export function startDrinking(state: NamibPulseState, nowIso: string): NamibPulseState {
  return { ...state, recovery: { ...state.recovery, drinkingSec: 4 }, events: addEvent(state.events, 'info', 'Hydratation 500 ml en cours…', nowIso), updatedAt: nowIso }
}

/** Starts a 4-second progressive calorie ration recovery sequence. */
export function startEating(state: NamibPulseState, nowIso: string): NamibPulseState {
  return { ...state, recovery: { ...state.recovery, eatingSec: 4 }, events: addEvent(state.events, 'info', 'Ration énergétique consommée…', nowIso), updatedAt: nowIso }
}

/** Simulates a threshold breach from the NamibPulse X1 watch twin ("Simuler un dépassement"). */
export function triggerBreach(state: NamibPulseState, scenario: BreachScenario, nowIso: string): NamibPulseState {
  if (scenario === 'immobility') {
    return {
      ...state,
      watch: { ...state.watch, vigilancePct: 25 },
      deadMan: { active: true, secondsRemaining: 15, sosDispatched: false },
      events: addEvent(state.events, 'critical', 'Immobilité détectée : compte à rebours 15 s lancé.', nowIso),
      updatedAt: nowIso,
    }
  }
  const watch =
    scenario === 'stress'
      ? { ...state.watch, bpm: 144 }
      : scenario === 'thirst'
        ? { ...state.watch, hydrationPct: 22 }
        : { ...state.watch, energyPct: 19 }
  const { alert, events } = evaluateAutoAlert({ ...state, activeAlert: null }, watch, nowIso)
  return { ...state, watch, stats: { ...state.stats, peakBpm: Math.max(state.stats.peakBpm, watch.bpm) }, activeAlert: alert, events, updatedAt: nowIso }
}

/** Triggers or acknowledges a desert environmental hazard (storm or CH2019 snake). */
export function triggerEnvHazard(state: NamibPulseState, hazard: EnvHazard, nowIso: string): NamibPulseState {
  const alert =
    hazard === 'snake'
      ? makeAlert('snake', 'Vipère détectée (CH2019)', 'Contournez le secteur Est par la crête sécurisée.')
      : makeAlert('storm', 'Orage imminent (68 km/h)', 'Repliez-vous dans l’abri et sécurisez le matériel.')
  return {
    ...state,
    envHazard: hazard,
    activeAlert: alert,
    events: addEvent(state.events, 'critical', alert.title, nowIso),
    updatedAt: nowIso,
  }
}

/** Acknowledges active environmental hazard. */
export function acknowledgeEnvHazard(state: NamibPulseState, nowIso: string): NamibPulseState {
  return { ...state, envHazard: null, activeAlert: null, events: addEvent(state.events, 'success', 'Zone sécurisée confirmée.', nowIso), updatedAt: nowIso }
}

/** Confirms explorer is conscious and clears the 15s Dead Man's Switch. */
export function confirmAlive(state: NamibPulseState, nowIso: string): NamibPulseState {
  return {
    ...state,
    watch: { ...state.watch, vigilancePct: 96 },
    deadMan: { active: false, secondsRemaining: 15, sosDispatched: false },
    events: addEvent(state.events, 'success', 'Explorateur conscient · alerte vie annulée.', nowIso),
    updatedAt: nowIso,
  }
}

interface StepRule {
  readonly isMet: (state: NamibPulseState) => boolean
  readonly blocker: (state: NamibPulseState) => string
}

/** Goal of each measurable step and the message shown while it is not reached. */
const STEP_RULES: Readonly<Partial<Record<JourneyStepId, StepRule>>> = {
  'camp-check': {
    isMet: (s) => s.campTasks.every((t) => t.checked),
    blocker: () => 'Cochez toutes les vérifications physiques du camp.',
  },
  'pack-prep': {
    isMet: (s) => isPackReady(s.packItems),
    blocker: (s) => (isMissingEssential(s.packItems) ? 'Mettez tout l’essentiel dans le sac.' : 'Sac trop lourd : retirez le superflu.'),
  },
  'dune-stress': {
    isMet: (s) => s.watch.bpm < 100,
    blocker: (s) => `Pouls trop élevé (${s.watch.bpm} BPM). Descendez sous 100 BPM.`,
  },
  'thirst-hunger': {
    isMet: (s) => s.watch.hydrationPct >= 50 && s.watch.energyPct >= 45,
    blocker: () => 'Buvez 500 ml et prenez une ration avant de repartir.',
  },
  'desert-nav': {
    isMet: (s) => s.crossing.walkedTicks >= CROSSING_TICKS && s.envHazard === null,
    blocker: () => 'Atteignez la balise du Cap Erg.',
  },
}

/** Outcome of a step check: either the goal is reached, or the sentence telling what is still missing. */
export type StepCheck = { readonly ok: true; readonly blocker: null } | { readonly ok: false; readonly blocker: string }

/** Validates active journey step or returns a clear blocker for red Duolingo drawer. */
export function canCompleteStep(state: NamibPulseState): StepCheck {
  const rule = state.activeStep ? STEP_RULES[state.activeStep] : undefined
  if (!rule || rule.isMet(state)) {
    return { ok: true, blocker: null }
  }
  return { ok: false, blocker: rule.blocker(state) }
}

/** Completes the open journey step or displays a blocking error drawer; `closeAtTick` schedules the automatic return to the path. */
export function completeActiveStep(state: NamibPulseState, nowIso: string, closeAtTick?: number): NamibPulseState {
  const check = canCompleteStep(state)
  if (!check.ok) {
    return { ...state, feedback: { tone: 'danger', title: 'Action requise', detail: check.blocker }, updatedAt: nowIso }
  }
  const nextUnlocked = Math.min(JOURNEY_STEPS.length - 1, Math.max(state.unlockedIndex, JOURNEY_STEPS.findIndex((s) => s.id === state.activeStep) + 1))
  const distanceKm = Number((state.stats.distanceKm + (state.activeStep === 'helipad-finish' ? 0 : 1.8)).toFixed(1))
  return {
    ...state,
    unlockedIndex: nextUnlocked,
    stats: { ...state.stats, distanceKm },
    feedback: { tone: 'success', title: 'Étape validée !', detail: 'Progression enregistrée sur NamibPulse X1.', closeAtTick },
    events: addEvent(state.events, 'success', `Étape validée : ${stepTitle(state.activeStep)}.`, nowIso),
    updatedAt: nowIso,
  }
}

/** Computes QrX16 mood and concise 1-sentence guidance for the HUD. */
export function getPulseMascot(state: NamibPulseState): { readonly mood: MascotMood; readonly message: string } {
  if (state.deadMan.active) {
    return { mood: 'alert', message: 'Confirme que tu es conscient maintenant !' }
  }
  if (state.activeAlert) {
    return { mood: 'alert', message: state.activeAlert.instruction }
  }
  if (state.watch.bpm > 110 || state.watch.hydrationPct < 40) {
    return { mood: 'attentive', message: 'Surveille tes jauges sur la NamibPulse X1.' }
  }
  const current = JOURNEY_STEPS[state.unlockedIndex]
  return { mood: 'calm', message: current ? `Prochaine étape : ${current.title}.` : 'Raid terminé, bravo !' }
}

/** Resets the NamibPulse journey back to step 1. */
export function resetJourney(nowIso: string): NamibPulseState {
  return createInitialPulseState(nowIso)
}
