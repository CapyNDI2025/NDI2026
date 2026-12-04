import { JOURNEY_STEPS } from './defaults.ts'
import { canCompleteStep, completeActiveStep } from './simulation.ts'
import type { JourneyStepId, NamibPulseState } from './types.ts'

/** Steps whose goal is measurable, so they validate themselves without a VALIDER tap. */
const SELF_VALIDATING_STEPS: ReadonlySet<JourneyStepId> = new Set<JourneyStepId>([
  'camp-check',
  'pack-prep',
  'dune-stress',
  'thirst-hunger',
  'desert-nav',
])

/** Ticks (1 s each) during which the success drawer stays visible before the sheet closes. */
export const SUCCESS_DISPLAY_TICKS = 2

function isCurrentStep(state: NamibPulseState): boolean {
  return state.activeStep !== null && JOURNEY_STEPS[state.unlockedIndex]?.id === state.activeStep
}

/** Validates the open step as soon as its goal is reached, scheduling the automatic return to the path. */
export function autoCompleteStep(state: NamibPulseState, nowIso: string): NamibPulseState {
  const step = state.activeStep
  if (!step || state.feedback || !SELF_VALIDATING_STEPS.has(step) || !isCurrentStep(state)) {
    return state
  }
  if (!canCompleteStep(state).ok) {
    return state
  }
  return completeActiveStep(state, nowIso, state.tickCount + SUCCESS_DISPLAY_TICKS)
}

/** Closes the step sheet once an automatic success has been shown long enough. */
export function closeExpiredFeedback(state: NamibPulseState, nowIso: string): NamibPulseState {
  const closeAt = state.feedback?.closeAtTick
  if (closeAt === undefined || state.tickCount < closeAt) {
    return state
  }
  return { ...state, activeStep: null, feedback: null, updatedAt: nowIso }
}

/** Applies the automatic journey rules after any action or sensor tick. */
export function settleJourney(state: NamibPulseState, nowIso: string): NamibPulseState {
  return autoCompleteStep(closeExpiredFeedback(state, nowIso), nowIso)
}
