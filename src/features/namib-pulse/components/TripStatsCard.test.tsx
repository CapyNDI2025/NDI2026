import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createInitialPulseState } from '../defaults.ts'
import { togglePackItem } from '../simulation.ts'
import { TripStatsCard } from './TripStatsCard.tsx'

const NOW = '2026-12-04T00:00:00.000Z'

describe('TripStatsCard', () => {
  afterEach(() => window.history.replaceState({}, '', '/montre'))

  it('shows the journey of the day from the shared watch state', () => {
    const base = createInitialPulseState(NOW)
    const state = togglePackItem({ ...base, unlockedIndex: 2, stats: { ...base.stats, distanceKm: 3.6 } }, 'water', NOW)
    render(<TripStatsCard state={state} />)

    const card = screen.getByRole('region', { name: 'Ton voyage aujourd’hui' })
    const value = (term: string): string | null => within(card).getByText(term).nextElementSibling?.textContent ?? null
    expect(value('Jour')).toBe('47')
    expect(value('Distance')).toBe('3,6 km')
    expect(value('Étapes validées')).toBe('2 sur 6')
    expect(value('Poids du sac')).toBe('4 kg sur 10 kg')
    expect(value('Prochaine étape')).toBe('Dune Est')
  })

  it('leads back to the path and to the partner watch page', () => {
    render(<TripStatsCard state={createInitialPulseState(NOW)} />)
    expect(screen.getByRole('link', { name: 'Voir la fiche équipement partenaire' })).toHaveAttribute('href', '/decathlon?article=montre')

    fireEvent.click(screen.getByRole('link', { name: 'Reprendre le parcours' }))
    expect(window.location.pathname).toBe('/voyage')
  })
})
