import { describe, expect, it } from 'vitest'
import { CATALOG_CORE } from './catalogCore.ts'

describe('CATALOG_CORE', () => {
  it('provides socks, gravel bike and helmet with valid models and SKUs', () => {
    expect(CATALOG_CORE.map((item) => item.id)).toEqual(['chaussettes', 'velo', 'casque'])
    for (const item of CATALOG_CORE) {
      expect(item.models.length).toBeGreaterThan(0)
      expect(item.models[0]?.skus.length).toBeGreaterThan(0)
      expect(item.reviews.length).toBeGreaterThanOrEqual(2)
    }
  })
})
