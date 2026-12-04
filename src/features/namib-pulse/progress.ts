import { formatPercent } from './format.ts'
import { describeCrossing } from './journey.ts'
import { PACK_LIMIT_KG, formatKg, packWeightKg } from './pack.ts'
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
      return `${formatKg(packWeightKg(state.packItems))} sur ${formatKg(PACK_LIMIT_KG)} dans le sac`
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
