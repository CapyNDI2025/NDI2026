import { DECATHLON_CATALOG } from '../decathlon/catalog.ts'
import type { DecathlonProduct, ProductId } from '../decathlon/logic.ts'

/**
 * Items of Léa's pack that match a product of the Decathlon catalog.
 * Only pairs backed by the catalog text: the NH Arpenaz 100 bag has two bottle holders
 * and offers the Quechua steel bottle as an accessory.
 */
export const PACK_GEAR: Readonly<Record<string, ProductId>> = {
  water: 'sac',
}

/** Decathlon product matching a pack item, `undefined` when the partner sells nothing like it. */
export function gearFor(itemId: string): DecathlonProduct | undefined {
  return DECATHLON_CATALOG.find((product) => product.id === PACK_GEAR[itemId])
}
