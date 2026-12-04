import { DECATHLON_CATALOG } from './catalog.ts'
import type { ProductId } from './logic.ts'

/** Page shown when no valid article is asked for in the address. */
export const DEFAULT_ARTICLE: ProductId = 'chaussettes'

const ARTICLE_PARAM = 'article'
const PACK_ITEM_PARAM = 'paquetage'

function isProductId(value: string | null): value is ProductId {
  return DECATHLON_CATALOG.some((product) => product.id === value)
}

/** Partner watch closest to the NamibPulse X1 (wrist cardio, GPS, altimeter): the Kiprun 900 by Coros. */
export const PARTNER_WATCH: ProductId = 'montre'

/** `/decathlon` with the article preselected. */
export function articleHref(productId: ProductId): string {
  const query = new URLSearchParams({ [ARTICLE_PARAM]: productId })
  return `/decathlon?${query.toString()}`
}

/** `/decathlon` with the article preselected, opened from an item of Léa's pack. */
export function gearHref(productId: ProductId, packItemId: string): string {
  const query = new URLSearchParams({ [ARTICLE_PARAM]: productId, [PACK_ITEM_PARAM]: packItemId })
  return `/decathlon?${query.toString()}`
}

/** Article asked for by `?article=`, or the default one when it is missing or unknown. */
export function readArticle(search: string): ProductId {
  const asked = new URLSearchParams(search).get(ARTICLE_PARAM)
  return isProductId(asked) ? asked : DEFAULT_ARTICLE
}

/** Pack item the visitor comes from (`?paquetage=`), `null` when not coming from the journey. */
export function readPackItemId(search: string): string | null {
  return new URLSearchParams(search).get(PACK_ITEM_PARAM)
}

/** Initial article of the page, read from the current address. */
export function initialArticle(): ProductId {
  return readArticle(window.location.search)
}

/** Puts the shown article in the address (`?article=`), keeping the other parameters, without a history entry. */
export function rememberArticle(productId: ProductId): void {
  const { pathname, search, hash } = window.location
  const query = new URLSearchParams(search)
  query.set(ARTICLE_PARAM, productId)
  window.history.replaceState(window.history.state, '', `${pathname}?${query.toString()}${hash}`)
}
