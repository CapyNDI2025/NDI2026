import { describe, expect, it } from 'vitest'
import { makeAccount, makeRequest } from '../../test/lifecycle-fixtures.ts'
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  cardFacts,
  cardFileName,
  cardLabel,
  cardPattern,
  hashString,
  memberNumber,
  pointerRatio,
  seededRandom,
  serializeCard,
} from './card-pattern.ts'

const HOSTILE = `<script>alert("x")</script> & 'Léa'`

function numbersOf(path: string): number[] {
  return path.match(/-?\d+(?:\.\d+)?/g)!.map(Number)
}

function hostileSvg(): SVGSVGElement {
  const markup = '<svg viewBox="0 0 10 10"><g><text>placeholder</text></g></svg>'
  const svg = new DOMParser().parseFromString(markup, 'text/html').querySelector('svg')!
  svg.querySelector('text')!.textContent = HOSTILE
  return svg
}

const paint = (element: Element) => ({
  getPropertyValue: (property: string) => (element.tagName === 'text' && property === 'fill' ? 'rgb(1, 2, 3)' : ''),
})

describe('hashString', () => {
  it('is stable, unsigned 32 bits and sensitive to every character', () => {
    expect(hashString('lea.martin')).toBe(hashString('lea.martin'))
    expect(hashString('lea.martin')).not.toBe(hashString('lea.martim'))
    expect(hashString('')).toBe(2166136261)
    expect(hashString('Léa')).toBeLessThan(2 ** 32)
  })
})

describe('seededRandom', () => {
  it('replays the same sequence in [0, 1) for the same seed', () => {
    const first = seededRandom(42)
    const second = seededRandom(42)
    const values = Array.from({ length: 50 }, () => first())
    expect(values).toEqual(Array.from({ length: 50 }, () => second()))
    expect(values.every((value) => value >= 0 && value < 1)).toBe(true)
    expect(new Set(values).size).toBe(50)
    expect(seededRandom(43)()).not.toBe(values[0])
  })
})

describe('cardPattern', () => {
  it('is deterministic for a login and unique across logins', () => {
    expect(cardPattern('lea.martin')).toEqual(cardPattern('lea.martin'))
    expect(cardPattern('lea.martin')).not.toEqual(cardPattern('noe.petit'))
  })

  it('draws three closed dune layers spanning the whole card width', () => {
    const { dunes } = cardPattern('lea.martin')
    expect(dunes).toHaveLength(3)
    expect(dunes.map((dune) => dune.opacity)).toEqual([0.3, 0.6, 1])
    for (const { d: dune } of dunes) {
      expect(dune).toMatch(/^M-?[\d.]+ 300V[\d.]+(C[\d. -]+){6}V300Z$/)
      const [start, , firstY, ...rest] = numbersOf(dune)
      const curves = rest.slice(0, -1)
      const ys = [firstY!, ...curves.filter((_, index) => index % 2 === 1)]
      expect(start).toBeLessThanOrEqual(0)
      expect(Math.max(...curves.filter((_, index) => index % 2 === 0))).toBeGreaterThanOrEqual(CARD_WIDTH)
      expect(Math.min(...ys)).toBeGreaterThan(180)
      expect(Math.max(...ys)).toBeLessThan(CARD_HEIGHT)
    }
  })

  it('links stars sorted from left to right inside the sky', () => {
    const { stars, constellation } = cardPattern('noe.petit')
    expect(stars).toHaveLength(6)
    expect(stars.map((star) => star.x)).toEqual(stars.map((star) => star.x).toSorted((a, b) => a - b))
    for (const star of stars) {
      expect(star.x).toBeGreaterThanOrEqual(320)
      expect(star.x).toBeLessThanOrEqual(CARD_WIDTH)
      expect(star.y).toBeLessThanOrEqual(CARD_HEIGHT / 2)
      expect(star.r).toBeGreaterThan(1)
    }
    expect(constellation).toBe(stars.map((star, index) => `${index === 0 ? 'M' : 'L'}${star.x} ${star.y}`).join(''))
  })
})

describe('card facts and label', () => {
  it('derives a stable member number from the account id', () => {
    expect(memberNumber('account-1')).toMatch(/^\d{4}-\d{4}$/)
    expect(memberNumber('account-1')).toBe(memberNumber('account-1'))
    expect(memberNumber('account-1')).not.toBe(memberNumber('account-2'))
  })

  it('describes the whole card for screen readers', () => {
    const facts = cardFacts(makeAccount({ status: 'active', login: 'lea.martin' }), 'lea.martin')
    expect(facts.mission).toBe('du 10 décembre 2026 au 10 avril 2027')
    expect(cardLabel(facts)).toBe(
      `Carte d'expédition de Léa Martin, identifiant lea.martin, Explorateur ou exploratrice, membre n° ${memberNumber('account-1')}, ` +
        'mission du 10 décembre 2026 au 10 avril 2027, équipement : Téléphone satellite, Balise GPS de détresse.',
    )
  })

  it('keeps unreadable dates as typed and says when no equipment is declared', () => {
    const request = makeRequest({ missionStart: '2026-13-40', equipment: [] })
    const facts = cardFacts(makeAccount({ request }), 'lea.martin')
    expect(facts.mission).toBe('du 2026-13-40 au 10 avril 2027')
    expect(cardLabel(facts)).toMatch(/, aucun équipement déclaré\.$/)
  })
})

describe('cardFileName', () => {
  it('names the file after a filesystem-safe login', () => {
    expect(cardFileName('lea.martin-diallo')).toBe('carte-expedition-lea.martin-diallo.svg')
    expect(cardFileName('../é v')).toBe('carte-expedition-..-v.svg')
  })
})

describe('pointerRatio', () => {
  const box = { left: 100, top: 50, width: 400, height: 200 }

  it.each([
    [300, 150, { x: 0.5, y: 0.5 }],
    [0, 0, { x: 0, y: 0 }],
    [900, 900, { x: 1, y: 1 }],
  ])('maps (%i, %i) into the unit square', (clientX, clientY, expected) => {
    expect(pointerRatio(clientX, clientY, box)).toEqual(expected)
  })

  it('centres the reflection on a box without size', () => {
    expect(pointerRatio(10, 10, { left: 0, top: 0, width: 0, height: 0 })).toEqual({ x: 0.5, y: 0.5 })
  })
})

describe('serializeCard', () => {
  it('produces a standalone, well-formed SVG with escaped text and resolved paint', () => {
    const svg = hostileSvg()
    const output = serializeCard(svg, paint)
    expect(output.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="')).toBe(true)
    expect(output).toContain('&lt;script&gt;')
    expect(output).toContain('style="fill:rgb(1, 2, 3)"')
    const parsed = new DOMParser().parseFromString(output, 'image/svg+xml')
    expect(parsed.querySelector('parsererror')).toBeNull()
    expect(parsed.querySelector('script')).toBeNull()
    expect(parsed.documentElement.namespaceURI).toBe(svg.namespaceURI)
    expect(parsed.querySelector('text')?.textContent).toBe(HOSTILE)
  })

  it('leaves the rendered card untouched', () => {
    const svg = hostileSvg()
    serializeCard(svg, paint)
    expect(svg.querySelector('text')?.hasAttribute('style')).toBe(false)
  })
})
