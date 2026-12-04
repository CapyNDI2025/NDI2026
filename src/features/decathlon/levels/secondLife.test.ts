import { describe, expect, it } from 'vitest'
import { secondLifeFor, SOURCE_LABELS } from './secondLife.ts'

describe('secondLife', () => {
  it('gives the bike repair and resale paths, worded as possible services', () => {
    const plan = secondLifeFor('velo')
    expect(plan?.items.map((item) => item.id)).toEqual(['entretien', 'stockage', 'notice', 'pieces', 'atelier', 'occasion'])
    expect(plan?.items.filter((item) => item.source === 'service').map((item) => item.id)).toEqual(['atelier', 'occasion'])
  })

  it('gives the socks durability and recycling, not a bike workshop', () => {
    const ids = secondLifeFor('chaussettes')?.items.map((item) => item.id)
    expect(ids).toContain('collecte')
    expect(ids).not.toContain('atelier')
  })

  it('has no plan for products outside the challenge pair', () => {
    expect(secondLifeFor('casque')).toBeUndefined()
    expect(Object.values(SOURCE_LABELS)).toEqual(['Fiche produit', 'Service possible', 'Conseil'])
  })
})
