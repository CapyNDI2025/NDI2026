import { describe, expect, it } from 'vitest'
import { DECATHLON_CATALOG } from './catalog.ts'
import { DECATHLON_MEDIA_BASE } from './catalogCore.ts'
import { CATALOG_EXTRA } from './catalogExtra.ts'

describe('DECATHLON_CATALOG', () => {
  it('combines core and extra Decathlon items into a 6-product catalog', () => {
    expect(CATALOG_EXTRA.map((item) => item.id)).toEqual(['tente', 'montre', 'sac'])
    expect(DECATHLON_CATALOG.map((item) => item.id)).toEqual([
      'chaussettes',
      'velo',
      'casque',
      'tente',
      'montre',
      'sac',
    ])
  })

  it('provides official Decathlon CDN photos on every model and multi-angle galleries on hero items', () => {
    for (const product of DECATHLON_CATALOG) {
      for (const model of product.models) {
        expect(model.images.length).toBeGreaterThanOrEqual(1)
        for (const imageUrl of model.images) {
          expect(imageUrl.startsWith(DECATHLON_MEDIA_BASE)).toBe(true)
        }
      }
    }
    expect(DECATHLON_CATALOG[0]!.models[0]!.images.length).toBeGreaterThanOrEqual(3)
    expect(DECATHLON_CATALOG[1]!.models[0]!.images.length).toBeGreaterThanOrEqual(4)
  })
})
