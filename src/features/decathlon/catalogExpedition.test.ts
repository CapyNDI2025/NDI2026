import { describe, expect, it } from 'vitest'
import { DECATHLON_CATALOG } from './catalog.ts'
import { CATALOG_EXPEDITION, EXPEDITION_LINKS } from './catalogExpedition.ts'

describe('CATALOG_EXPEDITION', () => {
  it('adds the imaginary expedition articles to the catalog', () => {
    expect(CATALOG_EXPEDITION.map((item) => item.id)).toEqual(['toyota', 'housse', 'bracelet', 'gourde'])
    expect(DECATHLON_CATALOG.slice(-4)).toEqual(CATALOG_EXPEDITION)
  })

  it.each(CATALOG_EXPEDITION.map((item) => [item.id, item] as const))('keeps %s a valid, clearly imaginary product', (_id, item) => {
    expect(item.imaginary).toBe(true)
    expect(item.guarantee).toMatch(/Article imaginaire de l’expédition/)
    expect([item.beginnerPitch, item.expertPitch, item.easySummary].every(Boolean)).toBe(true)
    expect(item.reviews.map((review) => review.level).toSorted()).toEqual(['debutant', 'expert'])
    expect(item.models).toHaveLength(1)
    expect(item.models[0]!.images).toEqual([])
    expect(item.models[0]!.skus[0]).toMatchObject({ online: false, stores: 0 })
  })

  it('points the expedition articles to their page in the app', () => {
    expect(EXPEDITION_LINKS.toyota?.href).toBe('/hq')
    expect(EXPEDITION_LINKS.housse?.href).toBe('/voyage')
    expect(EXPEDITION_LINKS.gourde).toEqual({ href: '/montre', label: 'Voir l’alerte « Gourde vide » de la montre' })
  })
})
