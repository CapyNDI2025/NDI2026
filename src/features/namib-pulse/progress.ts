import { JOURNEY_STEPS } from './defaults.ts'
import { formatKm, formatPercent } from './format.ts'
import { describeCrossing } from './journey.ts'
import { describePackLoad } from './pack.ts'
import type { ChecklistItem, NamibPulseState } from './types.ts'

function countChecked(items: readonly ChecklistItem[]): number {
  return items.filter((item) => item.checked).length
}

/**
 * What is left before the open step validates itself, or `null` when the step
 * has no goal (helipad) or no step is open.
 */
export function describeStepGoal(state: NamibPulseState): string | null {
  const { watch } = state
  switch (state.activeStep) {
    case 'camp-check':
      return `${countChecked(state.campTasks)} sur ${state.campTasks.length} vérifications faites`
    case 'pack-prep':
      return `${describePackLoad(state.packItems)} dans le sac`
    case 'dune-stress':
      return `Pouls ${watch.bpm} BPM, objectif sous 100`
    case 'thirst-hunger':
      return `Eau ${formatPercent(watch.hydrationPct)} sur 50 %, énergie ${formatPercent(watch.energyPct)} sur 45 %`
    case 'desert-nav':
      return describeCrossing(state)
    default:
      return null
  }
}

/** Léa's journey at a glance, as shown on /voyage: day, distance, steps, pack load and next step. */
export interface TripSummary {
  readonly day: number
  readonly distance: string
  readonly stepsDone: number
  readonly stepsTotal: number
  readonly packLoad: string
  readonly nextStep: string
}

/** Summary of the journey read from the shared NamibPulse state, for the watch page. */
export function tripSummary(state: NamibPulseState): TripSummary {
  const stepsTotal = JOURNEY_STEPS.length
  return {
    day: state.dayNumber,
    distance: formatKm(state.stats.distanceKm),
    stepsDone: Math.min(state.unlockedIndex, stepsTotal),
    stepsTotal,
    packLoad: describePackLoad(state.packItems),
    nextStep: JOURNEY_STEPS[state.unlockedIndex]?.title ?? 'Parcours terminé',
  }
}
