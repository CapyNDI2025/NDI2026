import { CROSSING_TICKS, JOURNEY_STEPS } from './defaults.ts'
import { openJourneyStep, tickWatchSimulation, triggerEnvHazard } from './simulation.ts'
import type { CrossingState, JourneyStepId, NamibPulseState } from './types.ts'

const KM_PER_TICK = 0.2

function isCurrent(state: NamibPulseState, stepId: JourneyStepId): boolean {
  return state.activeStep === stepId && JOURNEY_STEPS[state.unlockedIndex]?.id === stepId
}

/** Plans the hazard of a new crossing from the clock: deterministic, yet different from one raid to the next. */
function planCrossing(tickCount: number): CrossingState {
  return {
    walkedTicks: 0,
    hazardAtTick: tickCount + 2 + (tickCount % 4),
    hazard: tickCount % 2 === 0 ? 'storm' : 'snake',
  }
}

/**
 * Opens a step. Opening the current Cap Erg step starts a fresh crossing; reaching the
 * helipad completes the raid, so every node of the path shows as validated.
 */
export function openStep(state: NamibPulseState, stepId: JourneyStepId, nowIso: string): NamibPulseState {
  const opened = openJourneyStep(state, stepId, nowIso)
  if (isCurrent(opened, 'desert-nav')) {
    return { ...opened, crossing: planCrossing(opened.tickCount) }
  }
  return isCurrent(opened, 'helipad-finish') ? { ...opened, unlockedIndex: JOURNEY_STEPS.length } : opened
}

/** One second of the crossing: the hazard strikes when planned, walking pauses until it is acknowledged. */
export function walkCrossing(state: NamibPulseState, nowIso: string): NamibPulseState {
  const { crossing } = state
  if (!isCurrent(state, 'desert-nav') || state.feedback || state.envHazard) {
    return state
  }
  if (crossing.hazardAtTick !== null && state.tickCount >= crossing.hazardAtTick) {
    return { ...triggerEnvHazard(state, crossing.hazard, nowIso), crossing: { ...crossing, hazardAtTick: null } }
  }
  return { ...state, crossing: { ...crossing, walkedTicks: Math.min(CROSSING_TICKS, crossing.walkedTicks + 1) } }
}

/** Sensor tick followed by the crossing step. */
export function tickJourney(state: NamibPulseState, nowIso: string): NamibPulseState {
  return walkCrossing(tickWatchSimulation(state, nowIso), nowIso)
}

/** Distance left before the beacon, e.g. « 1,2 km avant la balise ». */
export function describeCrossing(state: NamibPulseState): string {
  if (state.envHazard) {
    return 'Mettez-vous à l’abri pour reprendre la marche'
  }
  const km = ((CROSSING_TICKS - state.crossing.walkedTicks) * KM_PER_TICK).toFixed(1).replace('.', ',')
  return `${km} km avant la balise`
}
