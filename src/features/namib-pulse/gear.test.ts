import { describe, expect, it } from 'vitest'
import { DECATHLON_CATALOG } from '../decathlon/catalog.ts'
import { createInitialPulseState } from './defaults.ts'
import { PACK_GEAR, gearFor } from './gear.ts'

const packIds = createInitialPulseState('2026-12-04T00:00:00.000Z').packItems.map((item) => item.id)

describe('pack gear', () => {
  it.each(Object.entries(PACK_GEAR))('links the real pack item %s to the catalog product %s', (itemId, productId) => {
    expect(packIds).toContain(itemId)
    expect(DECATHLON_CATALOG.map((product) => product.id)).toContain(productId)
    expect(gearFor(itemId)?.id).toBe(productId)
  })

  it('finds the bag for the bottles and nothing for items the partner does not sell', () => {
    expect(gearFor('water')?.name).toMatch(/Sac à dos randonnée Quechua/)
    expect(gearFor('drone')).toBeUndefined()
  })
})
