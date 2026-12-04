import { describe, expect, it } from 'vitest'
import type { CockpitVisitor } from './types.ts'
import { DEMO_ACCOUNTS, TILES, welcomeFor } from './welcome.ts'

const visitor = (kind: CockpitVisitor['kind']): CockpitVisitor => ({ displayName: 'Sacha Morel', roleLabel: 'Chef de mission', kind })

describe('welcomeFor', () => {
  it.each([
    { who: null, label: 'Se connecter', href: '/acces', first: 'acces' },
    { who: visitor('member'), label: 'Reprendre ma traversée', href: '/voyage', first: 'voyage' },
    { who: visitor('admin'), label: 'Ouvrir Star Command', href: '/hq', first: 'hq' },
    { who: visitor('lead'), label: 'Suivre mon équipe', href: '/acces', first: 'acces' },
    { who: visitor('pending'), label: 'Suivre ma demande', href: '/acces', first: 'acces' },
    { who: visitor('paused'), label: "Voir l'état de mon compte", href: '/acces', first: 'acces' },
    { who: visitor('closed'), label: 'Voir mon dossier', href: '/acces', first: 'acces' },
  ])('mène $label vers $href et place la tuile $first en tête', ({ who, label, href, first }) => {
    const welcome = welcomeFor(who)

    expect(welcome.cta).toEqual({ label, href })
    expect(welcome.tiles[0]).toBe(first)
    expect(welcome.tiles.toSorted()).toEqual([...Object.keys(TILES), 'terminal'].toSorted())
  })

  it('salue le visiteur connecté par son nom et accueille un visiteur anonyme', () => {
    expect(welcomeFor(visitor('lead')).greeting).toBe('Bonjour Sacha Morel')
    expect(welcomeFor(null).greeting).toBe('Léa marche, le QG veille.')
  })

  it('explique une demande en attente, un accès en pause et un compte refusé ou fermé', () => {
    expect(welcomeFor(visitor('pending')).message).toContain("en cours d'examen")
    expect(welcomeFor(visitor('paused')).message).toContain('en pause')
    expect(welcomeFor(visitor('closed')).message).toContain('refusée ou le compte est fermé')
  })
})

describe('DEMO_ACCOUNTS', () => {
  it("reprend les comptes du jeu de démonstration du QG, avec l'identifiant de Léa", () => {
    expect(DEMO_ACCOUNTS.map((account) => `${account.name} · ${account.label}`)).toEqual([
      'Camille Durand · QG : administration',
      'Sacha Morel · Chef ou cheffe de mission',
      'Léa Martin (lea.martin) · Compte actif',
      'Noé Petit · En attente de prise en charge',
      'Inès Roux · En pause',
    ])
  })
})
