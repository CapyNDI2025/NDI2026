import { afterEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_ARTICLE,
  PARTNER_WATCH,
  articleHref,
  gearHref,
  initialArticle,
  readArticle,
  readPackItemId,
  rememberArticle,
} from './gearLink.ts'

describe('gear deep link', () => {
  afterEach(() => window.history.replaceState({}, '', '/'))

  it('builds a /decathlon address that preselects the article and names the pack item', () => {
    const href = gearHref('velo', 'water')
    expect(href).toBe('/decathlon?article=velo&paquetage=water')
    expect(readArticle(href.slice(href.indexOf('?')))).toBe('velo')
    expect(readPackItemId(href.slice(href.indexOf('?')))).toBe('water')
  })

  it.each([
    ['?article=chaussettes', 'chaussettes'],
    ['?article=sac', 'sac'],
    ['?article=tente&paquetage=chair', 'tente'],
    ['?article=inconnu', DEFAULT_ARTICLE],
    ['', DEFAULT_ARTICLE],
  ])('reads %j as the %s article', (search, expected) => {
    expect(readArticle(search)).toBe(expected)
  })

  it('has no pack item when the visitor does not come from the journey', () => {
    expect(readPackItemId('?article=velo')).toBeNull()
  })

  it('reads the initial article from the current address', () => {
    window.history.replaceState({}, '', '/decathlon?article=casque')
    expect(initialArticle()).toBe('casque')
  })

  it('writes the shown article in the address, keeps the pack item and adds no history entry', () => {
    window.history.replaceState({}, '', '/decathlon?article=velo&paquetage=water#fiche')
    const entries = window.history.length

    rememberArticle('tente')

    expect(window.location.search).toBe('?article=tente&paquetage=water')
    expect(window.location.hash).toBe('#fiche')
    expect(window.history.length).toBe(entries)
  })
})

describe('article link', () => {
  it('opens the partner watch page from its own address', () => {
    const href = articleHref(PARTNER_WATCH)
    expect(href).toBe('/decathlon?article=montre')
    expect(readArticle(href.slice(href.indexOf('?')))).toBe(PARTNER_WATCH)
  })
})
