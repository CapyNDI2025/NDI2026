import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createInitialMissionState } from '../defaults.ts'
import { STORAGE_KEY } from '../sync.ts'
import { StarCommandHq } from './StarCommandHq.tsx'

const NOW = '2026-12-03T12:00:00.000Z'

describe('StarCommandHq', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => window.localStorage.clear())

  it('shows live telemetry and logs every simulated event', async () => {
    const user = userEvent.setup()
    render(<StarCommandHq />)

    expect(screen.getByRole('heading', { name: /Star Command/ })).toBeInTheDocument()
    expect(screen.getByText(/Étape 1\/6/)).toBeInTheDocument()
    expect(screen.getByText('Aucune alerte vie')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ouvrir la vue explorateur' })).toHaveAttribute('href', '/voyage')

    const log = within(screen.getByRole('region', { name: 'Historique des événements' }))

    await user.click(screen.getByRole('button', { name: /Alerte Serpent/ }))
    expect(log.getByText(/Alerte déclenchée : Alerte Serpent/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Orage imminent' }))
    await user.click(screen.getByRole('button', { name: 'Coup de chaleur' }))
    expect(screen.getByText(/Risque critical/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Batterie critique radio' }))
    await user.click(screen.getByRole('button', { name: 'Batterie critique QrX16' }))
    expect(screen.getByText('Radio satellite : 12 %')).toBeInTheDocument()
    expect(screen.getByText('Robot QrX16 : 12 %')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Immobilisation/ }))
    expect(screen.getByText('CRITIQUE')).toBeInTheDocument()
    expect(screen.getByText(/Dead Man's Switch actif : 15 s/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Réinitialiser la démo' }))
    expect(screen.getByText('Aucune alerte vie')).toBeInTheDocument()
    expect(screen.getByText('NORMAL')).toBeInTheDocument()
  })

  it('follows the explorer state, SOS and evacuation in real time', () => {
    render(<StarCommandHq />)
    const base = createInitialMissionState(NOW)
    const publish = (next: typeof base): void => {
      act(() => {
        window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: JSON.stringify(next) }))
      })
    }

    publish({ ...base, currentCard: 'pack-check', vigilance: 'fatigue', deadMan: { ...base.deadMan, active: true, sosDispatched: true } })
    expect(screen.getByText(/Étape 4\/6/)).toBeInTheDocument()
    expect(screen.getByText('FATIGUE')).toBeInTheDocument()
    expect(screen.getByText(/SOS transmis au QG/)).toBeInTheDocument()

    publish({ ...base, physicalItems: base.physicalItems.map((item) => ({ ...item, checked: true })) })
    expect(screen.getByText('Décision de départ : GO')).toBeInTheDocument()

    publish({ ...base, evacuation: { active: true, destination: 'camp', dispatchedAt: NOW } })
    expect(screen.getByText('Évacuation QrX16 en cours')).toBeInTheDocument()
  })
})
