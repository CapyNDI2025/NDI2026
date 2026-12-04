import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CockpitHome } from './CockpitHome.tsx'
import type { CockpitVisitor } from './types.ts'

const TITLE = "L'assistance numérique de l'explorateur en conditions extrêmes"
const ADMIN: CockpitVisitor = { displayName: 'Camille Durand', roleLabel: 'QG : administration', kind: 'admin' }

function tileTargets(): readonly (string | null)[] {
  const axes = screen.getByRole('region', { name: 'Les axes du sujet' })
  return within(axes)
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'))
}

describe('CockpitHome', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('présente le sujet national et rappelle les comptes de démonstration au visiteur anonyme', () => {
    render(<CockpitHome visitor={null} onNavigate={vi.fn<(path: string) => void>()} />)

    expect(screen.getByRole('heading', { level: 1, name: TITLE })).toBeVisible()
    const hero = within(screen.getByRole('region', { name: TITLE }))
    expect(hero.getByText('Bienvenue au cockpit')).toBeVisible()
    expect(hero.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/acces')
    const demo = screen.getByRole('list', { name: 'Comptes de démonstration, sans mot de passe' })
    expect(within(demo).getByText('Léa Martin (lea.martin)')).toBeVisible()
    expect(tileTargets()).toEqual(['/acces', '/voyage', '/montre', '/hq', '/decathlon'])
  })

  it("raconte le jour 47 de Léa dans le journal de bord, en vrai texte pour les lecteurs d'écran", () => {
    render(<CockpitHome visitor={null} onNavigate={vi.fn<(path: string) => void>()} />)

    const journal = screen.getByRole('region', { name: 'Journal de bord' })
    expect(journal).toHaveTextContent('Jour 47')
    expect(journal).toHaveTextContent('NamibPulse X1')
    expect(journal).toHaveTextContent('QrX16')
  })

  it("adapte le salut, le rôle, l'appel à l'action et l'ordre des tuiles au compte connecté", () => {
    const onNavigate = vi.fn<(path: string) => void>()
    render(<CockpitHome visitor={ADMIN} onNavigate={onNavigate} />)

    expect(screen.getByText('Bonjour Camille Durand')).toBeVisible()
    expect(screen.getByText('QG : administration')).toBeVisible()
    expect(screen.queryByRole('list', { name: 'Comptes de démonstration, sans mot de passe' })).not.toBeInTheDocument()
    expect(tileTargets()).toEqual(['/hq', '/acces', '/montre', '/voyage', '/decathlon'])

    fireEvent.click(screen.getByRole('link', { name: 'Ouvrir Star Command' }))
    expect(onNavigate).toHaveBeenCalledWith('/hq')
  })

  it("active le mode fatigue depuis l'en-tête de la page", () => {
    render(<CockpitHome visitor={ADMIN} onNavigate={vi.fn<(path: string) => void>()} />)
    const toggle = screen.getByRole('button', { name: 'Mode fatigue' })

    fireEvent.click(toggle)

    expect(toggle).toHaveAttribute('aria-pressed', 'true')
  })
})
