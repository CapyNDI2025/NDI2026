import { describe, expect, it } from 'vitest'
import { DECATHLON_CATALOG } from './catalog.ts'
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
})
