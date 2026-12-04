import { describe, expect, it } from 'vitest'
import { ADMIN, LEAD, SYSTEM_ACTOR } from '../../test/lifecycle-fixtures.ts'
import { AVATAR_TONES, colorIndex, initials } from './avatar.ts'

describe('initials', () => {
  it.each([
    ['Camille Durand', 'CD'],
    ['  léa   martin ', 'LM'],
    ['Marie de La Fontaine', 'MF'],
    ['émile zola', 'ÉZ'],
    ['Système', 'S'],
    ['', ''],
  ])('reads « %s » as « %s »', (name, expected) => {
    expect(initials(name)).toBe(expected)
  })
})

describe('colorIndex', () => {
  const ids = [ADMIN.id, LEAD.id, SYSTEM_ACTOR.id, 'demo-member', 'account-1']

  it('gives the same tone to the same id, within the palette', () => {
    for (const id of ids) {
      const tone = colorIndex(id, AVATAR_TONES)

      expect(colorIndex(id, AVATAR_TONES)).toBe(tone)
      expect(tone).toBeGreaterThanOrEqual(0)
      expect(tone).toBeLessThan(AVATAR_TONES)
    }
  })

  it('spreads the demo actors over several tones', () => {
    expect(new Set(ids.map((id) => colorIndex(id, AVATAR_TONES))).size).toBeGreaterThan(2)
  })

  it('maps an empty id to the first tone', () => {
    expect(colorIndex('', AVATAR_TONES)).toBe(0)
  })
})
