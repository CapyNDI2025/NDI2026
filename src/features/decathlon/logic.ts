export type ProductId = 'chaussettes' | 'velo' | 'casque' | 'tente' | 'montre' | 'sac' | 'toyota' | 'housse' | 'bracelet' | 'gourde'
export type ProductKind = 'essential' | 'technical' | 'headgear' | 'shelter' | 'wearable' | 'backpack'
export type ExpertiseLevel = 'debutant' | 'expert'
export type ReadingMode = 'standard' | 'easy'
export type WearZone = 'feet' | 'ride' | 'head' | 'camp' | 'wrist' | 'back'
export type ShapeProfile = 'soft' | 'angular' | 'dome' | 'shelter' | 'dial' | 'pack' | 'calm'
export type MediaPlacement = 'bottom' | 'hero-top' | 'top-crown' | 'side-left' | 'side-right'

export interface ProductSku {
  readonly id: string
  readonly size: string
  readonly price: number
  readonly previousPrice?: number
  readonly online: boolean
  readonly stores: number
}

export interface ProductModel {
  readonly id: string
  readonly colorLabel: string
  readonly colorToken: 'black' | 'white' | 'frost' | 'smoke' | 'sand' | 'volt'
  readonly composition: string
  readonly sparePartsUrl?: string
  readonly images: readonly string[]
  readonly skus: readonly ProductSku[]
}

export interface ProductBenefit {
  readonly id: string
  readonly label: string
  readonly detail: string
}

export interface ProductSpec {
  readonly id: string
  readonly title: string
  readonly body: string
}

export interface JargonEntry {
  readonly term: string
  readonly plain: string
}

export interface ContextualReview {
  readonly id: string
  readonly level: ExpertiseLevel
  readonly author: string
  readonly score: string
  readonly text: string
}

export interface CarbonBreakdown {
  readonly total: number
  readonly use: number
  readonly transport: number
  readonly endOfLife: number
}

export interface DecathlonProduct {
  readonly id: ProductId
  readonly kind: ProductKind
  readonly brand: string
  readonly name: string
  readonly rating: number
  readonly reviewCount: number
  readonly guarantee: string
  readonly beginnerPitch: string
  readonly expertPitch: string
  readonly easySummary: string
  readonly carbon?: CarbonBreakdown
  /** Article inventé pour l'expédition : la fiche n'affiche ni prix ni note. */
  readonly imaginary?: boolean
  readonly jargon: readonly JargonEntry[]
  readonly benefits: readonly ProductBenefit[]
  readonly specs: readonly ProductSpec[]
  readonly accessories: readonly string[]
  readonly reviews: readonly ContextualReview[]
  readonly models: readonly ProductModel[]
}

export interface AdaptedCopy {
  readonly pitch: string
  readonly showJargonHelp: boolean
}

export interface VisualTheme {
  readonly wearZone: WearZone
  readonly shapeProfile: ShapeProfile
  readonly surfaceMood: ProductModel['colorToken']
  readonly mediaPlacement: MediaPlacement
}

const KIND_THEME_MAP: Readonly<
  Record<ProductKind, { readonly wearZone: WearZone; readonly shapeProfile: ShapeProfile; readonly mediaPlacement: MediaPlacement }>
> = {
  essential: { wearZone: 'feet', shapeProfile: 'soft', mediaPlacement: 'bottom' },
  technical: { wearZone: 'ride', shapeProfile: 'angular', mediaPlacement: 'hero-top' },
  headgear: { wearZone: 'head', shapeProfile: 'dome', mediaPlacement: 'top-crown' },
  shelter: { wearZone: 'camp', shapeProfile: 'shelter', mediaPlacement: 'hero-top' },
  wearable: { wearZone: 'wrist', shapeProfile: 'dial', mediaPlacement: 'side-left' },
  backpack: { wearZone: 'back', shapeProfile: 'pack', mediaPlacement: 'side-right' },
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function filterCatalog(
  catalog: readonly DecathlonProduct[],
  query: string,
): readonly DecathlonProduct[] {
  const needle = normalizeSearch(query)
  if (!needle) return catalog
  return catalog.filter((item) => {
    const haystack = normalizeSearch(
      `${item.id} ${item.name} ${item.brand} ${item.beginnerPitch} ${item.expertPitch}`,
    )
    return haystack.includes(needle)
  })
}

export function recommendBikeSize(heightCm: number): string {
  if (heightCm < 166) return 'XS'
  if (heightCm < 173) return 'S'
  if (heightCm < 181) return 'M'
  if (heightCm < 188) return 'L'
  if (heightCm < 195) return 'XL'
  return 'XXL'
}

/** Index of the size the guide advises for this height on a technical product; otherwise, or when missing, the first size. */
export function recommendedSkuIndex(
  product: DecathlonProduct | undefined,
  skus: readonly ProductSku[],
  heightCm: number,
): number {
  if (product?.kind !== 'technical') return 0
  return Math.max(0, skus.findIndex((sku) => sku.size === recommendBikeSize(heightCm)))
}

export function computePackPrice(
  unitPrice: number,
  packCount: number,
): { readonly total: number; readonly pairs: number } {
  const safePacks = Math.max(1, Math.floor(packCount))
  return {
    total: Number((unitPrice * safePacks).toFixed(2)),
    pairs: safePacks * 3,
  }
}

export function computeDiscountPercent(price: number, previousPrice?: number): number {
  if (!previousPrice || previousPrice <= price) {
    return 0
  }
  return Math.round((1 - price / previousPrice) * 100)
}

export function prioritizeReviews(
  reviews: readonly ContextualReview[],
  level: ExpertiseLevel,
): readonly ContextualReview[] {
  return reviews.toSorted((a, b) => {
    if (a.level === b.level) return 0
    return a.level === level ? -1 : 1
  })
}

export function buildAdaptedCopy(
  product: DecathlonProduct,
  level: ExpertiseLevel,
  readingMode: ReadingMode,
): AdaptedCopy {
  if (readingMode === 'easy') {
    return { pitch: product.easySummary, showJargonHelp: true }
  }
  if (level === 'expert') {
    return { pitch: product.expertPitch, showJargonHelp: false }
  }
  return { pitch: product.beginnerPitch, showJargonHelp: true }
}

export function buildVisualTheme(
  product: DecathlonProduct,
  model: ProductModel,
  readingMode: ReadingMode,
): VisualTheme {
  const base = KIND_THEME_MAP[product.kind]
  if (readingMode === 'easy') {
    return {
      wearZone: base.wearZone,
      shapeProfile: 'calm',
      surfaceMood: model.colorToken,
      mediaPlacement: 'hero-top',
    }
  }

  return {
    wearZone: base.wearZone,
    shapeProfile: base.shapeProfile,
    surfaceMood: model.colorToken,
    mediaPlacement: base.mediaPlacement,
  }
}
