import { describe, expect, it } from 'vitest'
import {
  buildAdaptedCopy,
  buildVisualTheme,
  computeDiscountPercent,
  computePackPrice,
  filterCatalog,
  prioritizeReviews,
  recommendBikeSize,
  recommendedSkuIndex,
  type ContextualReview,
  type DecathlonProduct,
} from './logic.ts'

/** Size of a frame or a garment, the other fields do not matter to the size guide. */
const sku = (size: string) => ({ id: size, size, price: 1, online: true, stores: 0 })

const SAMPLE_BIKE: DecathlonProduct = {
  id: 'velo',
  kind: 'technical',
  brand: 'VAN RYSEL',
  name: 'Vélo gravel SRAM Apex 1x12v, GRVL AF Beige',
  rating: 4.46,
  reviewCount: 137,
  guarantee: 'Garantie à vie cadre, 5 ans fourche carbone',
  beginnerPitch: 'Un seul plateau simple à utiliser et des pneus larges de 45 mm pour rouler partout.',
  expertPitch: 'Cadre Alu 6061, fourche carbone, SRAM Apex 1x12 (40T / 11-44) et freins hydrauliques.',
  easySummary: 'Vélo polyvalent route et chemins. Facile à piloter avec 12 vitesses simples.',
  jargon: [
    { term: 'SRAM Apex 1x12', plain: 'Un seul levier pour 12 vitesses, sans dérailleur avant.' },
  ],
  benefits: [{ id: 'vitesses', label: '12 vitesses', detail: 'Mono plateau 40T' }],
  specs: [{ id: 'cadre', title: 'Cadre Aluminium', body: 'Géométrie endurance confortable.' }],
  accessories: ['Sacoche de cadre 4 L'],
  reviews: [],
  models: [
    {
      id: '8766974',
      colorLabel: 'beige crème',
      colorToken: 'sand',
      composition: 'Cadre 100% Aluminium',
      images: ['https://example.com/bike.jpg'],
      skus: [{ id: 'sku-m', size: 'M', price: 1149.99, previousPrice: 1349.99, online: true, stores: 6 }],
    },
  ],
}

describe('decathlon logic', () => {
  it('maps rider height in cm to the right gravel frame size', () => {
    expect(recommendedSkuIndex(SAMPLE_BIKE, [sku('XS'), sku('M')], 176)).toBe(1)
    expect(recommendedSkuIndex(SAMPLE_BIKE, [sku('XS')], 176)).toBe(0)
    expect(recommendedSkuIndex({ ...SAMPLE_BIKE, kind: 'essential' }, [sku('XS'), sku('M')], 176)).toBe(0)
    expect(recommendedSkuIndex(undefined, [sku('M')], 176)).toBe(0)
    expect(recommendBikeSize(160)).toBe('XS')
    expect(recommendBikeSize(170)).toBe('S')
    expect(recommendBikeSize(176)).toBe('M')
    expect(recommendBikeSize(184)).toBe('L')
    expect(recommendBikeSize(192)).toBe('XL')
    expect(recommendBikeSize(198)).toBe('XXL')
  })

  it('computes pack total price and total pairs for essential items', () => {
    expect(computePackPrice(3.99, 1)).toEqual({ total: 3.99, pairs: 3 })
    expect(computePackPrice(3.99, 3)).toEqual({ total: 11.97, pairs: 9 })
    expect(computePackPrice(3.99, 0)).toEqual({ total: 3.99, pairs: 3 })
  })

  it('computes discount percentage safely when previous price is higher', () => {
    expect(computeDiscountPercent(1149.99, 1349.99)).toBe(15)
    expect(computeDiscountPercent(100, undefined)).toBe(0)
    expect(computeDiscountPercent(100, 90)).toBe(0)
  })

  it('prioritizes reviews matching the active expertise level first', () => {
    const reviews: readonly ContextualReview[] = [
      { id: 'r1', level: 'debutant', author: 'Léo', score: '5/5', text: 'Facile à prendre en main.' },
      { id: 'r2', level: 'expert', author: 'Marc', score: '4.5/5', text: 'Cassette 11-44 bien étagée.' },
    ]

    expect(prioritizeReviews(reviews, 'expert').map((r) => r.id)).toEqual(['r2', 'r1'])
    expect(prioritizeReviews(reviews, 'debutant').map((r) => r.id)).toEqual(['r1', 'r2'])
    const sameLevel = [reviews[1]!, { ...reviews[1]!, id: 'r3' }]
    expect(prioritizeReviews(sameLevel, 'debutant').map((r) => r.id)).toEqual(['r2', 'r3'])
  })

  it('adapts pitch and jargon visibility according to expertise and reading mode', () => {
    const beginnerStandard = buildAdaptedCopy(SAMPLE_BIKE, 'debutant', 'standard')
    expect(beginnerStandard.pitch).toBe(SAMPLE_BIKE.beginnerPitch)
    expect(beginnerStandard.showJargonHelp).toBe(true)

    const expertStandard = buildAdaptedCopy(SAMPLE_BIKE, 'expert', 'standard')
    expect(expertStandard.pitch).toBe(SAMPLE_BIKE.expertPitch)
    expect(expertStandard.showJargonHelp).toBe(false)

    const easyMode = buildAdaptedCopy(SAMPLE_BIKE, 'expert', 'easy')
    expect(easyMode.pitch).toBe(SAMPLE_BIKE.easySummary)
    expect(easyMode.showJargonHelp).toBe(true)
  })

  it('derives distinct wear zone, div shape, media placement and color mood per product and color', () => {
    const bikeModel = SAMPLE_BIKE.models[0]!
    const bikeTheme = buildVisualTheme(SAMPLE_BIKE, bikeModel, 'standard')
    expect(bikeTheme).toEqual({
      wearZone: 'ride',
      shapeProfile: 'angular',
      surfaceMood: 'sand',
      mediaPlacement: 'hero-top',
    })

    const sockProduct: DecathlonProduct = { ...SAMPLE_BIKE, id: 'chaussettes', kind: 'essential' }
    const sockModel = { ...bikeModel, colorToken: 'frost' as const }
    const sockTheme = buildVisualTheme(sockProduct, sockModel, 'standard')
    expect(sockTheme).toEqual({
      wearZone: 'feet',
      shapeProfile: 'soft',
      surfaceMood: 'frost',
      mediaPlacement: 'bottom',
    })

    const easyTheme = buildVisualTheme(SAMPLE_BIKE, bikeModel, 'easy')
    expect(easyTheme.shapeProfile).toBe('calm')
    expect(easyTheme.mediaPlacement).toBe('hero-top')

    const helmetProduct: DecathlonProduct = { ...SAMPLE_BIKE, id: 'casque', kind: 'headgear' }
    const helmetTheme = buildVisualTheme(helmetProduct, bikeModel, 'standard')
    expect(helmetTheme.wearZone).toBe('head')
    expect(helmetTheme.shapeProfile).toBe('dome')
    expect(helmetTheme.mediaPlacement).toBe('top-crown')

    const tentProduct: DecathlonProduct = { ...SAMPLE_BIKE, id: 'tente', kind: 'shelter' }
    const tentTheme = buildVisualTheme(tentProduct, bikeModel, 'standard')
    expect(tentTheme.wearZone).toBe('camp')
    expect(tentTheme.shapeProfile).toBe('shelter')
    expect(tentTheme.mediaPlacement).toBe('hero-top')

    const watchProduct: DecathlonProduct = { ...SAMPLE_BIKE, id: 'montre', kind: 'wearable' }
    const watchTheme = buildVisualTheme(watchProduct, bikeModel, 'standard')
    expect(watchTheme.wearZone).toBe('wrist')
    expect(watchTheme.shapeProfile).toBe('dial')
    expect(watchTheme.mediaPlacement).toBe('side-left')

    const packProduct: DecathlonProduct = { ...SAMPLE_BIKE, id: 'sac', kind: 'backpack' }
    const packTheme = buildVisualTheme(packProduct, bikeModel, 'standard')
    expect(packTheme.wearZone).toBe('back')
    expect(packTheme.shapeProfile).toBe('pack')
    expect(packTheme.mediaPlacement).toBe('side-right')
  })

  it('filters catalog items by name, brand or description without accent sensitivity', () => {
    const watch: DecathlonProduct = {
      ...SAMPLE_BIKE,
      id: 'montre',
      kind: 'wearable',
      brand: 'KIPRUN · COROS',
      name: 'Montre connectée GPS Kiprun 900',
    }
    const items = [SAMPLE_BIKE, watch]

    expect(filterCatalog(items, '')).toHaveLength(2)
    expect(filterCatalog(items, 'velo').map((i) => i.id)).toEqual(['velo'])
    expect(filterCatalog(items, 'coros').map((i) => i.id)).toEqual(['montre'])
    expect(filterCatalog(items, 'inexistant')).toEqual([])
  })
})
