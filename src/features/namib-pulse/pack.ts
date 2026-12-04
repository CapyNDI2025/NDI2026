import type { PackItem } from './types.ts'

/** Most the explorer can carry across the dunes. */
export const PACK_LIMIT_KG = 10

/** Weight of the items put in the pack. */
export function packWeightKg(items: readonly PackItem[]): number {
  return items.reduce((total, item) => (item.checked ? total + item.weightKg : total), 0)
}

/** Whether some essential item is still missing from the pack. */
export function isMissingEssential(items: readonly PackItem[]): boolean {
  return items.some((item) => item.essential && !item.checked)
}

/** Whether every essential item is in and the pack stays under the limit. */
export function isPackReady(items: readonly PackItem[]): boolean {
  return !isMissingEssential(items) && packWeightKg(items) <= PACK_LIMIT_KG
}

/** French weight, e.g. « 8,5 kg ». */
export function formatKg(kg: number): string {
  return `${String(Math.round(kg * 10) / 10).replace('.', ',')} kg`
}

/** Load of the pack against the limit, e.g. « 8,5 kg sur 10 kg ». */
export function describePackLoad(items: readonly PackItem[]): string {
  return `${formatKg(packWeightKg(items))} sur ${formatKg(PACK_LIMIT_KG)}`
}
