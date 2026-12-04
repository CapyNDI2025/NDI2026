import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { COMFORT_STORAGE_KEY } from '../comfort/useComfortMode.ts'
import { createInitialPulseState } from '../namib-pulse/defaults.ts'
import type { NamibPulseState } from '../namib-pulse/types.ts'
import { CampEnvironmentPanel } from './CampEnvironmentPanel.tsx'

/** Léa's state at `utc` (Namibia is UTC+2), with optional changes. */
function stateAt(utc: string, change: Partial<NamibPulseState> = {}): NamibPulseState {
  return { ...createInitialPulseState(`2026-12-04T${utc}:00.000Z`), ...change }
}

async function openPanel(state: NamibPulseState, onSnakeDetected = vi.fn<() => void>()) {
  const user = userEvent.setup()
  const { container } = render(<CampEnvironmentPanel state={state} onSnakeDetected={onSnakeDetected} />)
  await user.click(screen.getByText('Environnement du camp'))
  return { user, panel: container.querySelector('details'), onSnakeDetected }
}

describe('CampEnvironmentPanel', () => {
  afterEach(() => {
    window.localStorage.clear()
  })

  it('opens on the morning weather, the 12 h forecast and the storm due in the afternoon', async () => {
    const { panel } = await openPanel(stateAt('06:30'))
    expect(panel).toHaveAttribute('open')
    expect(panel).not.toHaveAttribute('data-calm')
    expect(screen.getByLabelText('Météo du camp maintenant')).toHaveTextContent('Heure Namibie8 h · jour')
    const slots = within(screen.getByRole('list', { name: 'Prévision sur 12 h' })).getAllByRole('listitem')
    expect(slots).toHaveLength(6)
    expect(slots[0]).toHaveTextContent('10 h')
    expect(screen.getByText(/^Orage prévu vers 1[6-9] h/)).toBeInTheDocument()
    expect(screen.getAllByText(/orage, vent 68 km\/h/).length).toBeGreaterThan(0)
  })

  it('postpones the departure on a scorching afternoon when Léa runs short of water', async () => {
    await openPanel(stateAt('13:00', { watch: { ...createInitialPulseState().watch, hydrationPct: 24 } }))
    expect(screen.getByText('Reporter le départ : risque de coup de chaleur')).toHaveAttribute('aria-live', 'polite')
    expect(screen.getByText(/Reporter la sortie/)).toBeInTheDocument()
    expect(screen.getByText(/Facteurs : air 4\d °C, sol \d\d °C, eau 24 %\./)).toBeInTheDocument()
  })

  it('keeps a quiet night on vigilance, under the moon and with no storm ahead', async () => {
    await openPanel(stateAt('21:30'))
    expect(screen.getByText('Vigilance : conditions supportables')).toBeInTheDocument()
    expect(screen.getByText('Facteurs : aucun.')).toBeInTheDocument()
    expect(screen.getByText('Aucun orage prévu dans les 12 prochaines heures.')).toBeInTheDocument()
    expect(screen.getAllByText(/^nuit, vent/).length).toBeGreaterThan(0)
  })

  it('lets CH2019 raise a snake alert and announces it out loud', async () => {
    const { user, onSnakeDetected } = await openPanel(stateAt('06:30'))
    await user.click(screen.getByRole('button', { name: 'Simuler une détection' }))
    expect(onSnakeDetected).toHaveBeenCalledOnce()

    render(<CampEnvironmentPanel state={stateAt('06:30', { envHazard: 'snake' })} onSnakeDetected={onSnakeDetected} />)
    expect(screen.getByText(/CH2019 : serpent détecté près du camp/)).toHaveAttribute('aria-live', 'assertive')
  })

  it('shows and hides the QrX16 way back to the camp', async () => {
    const { user } = await openPanel(stateAt('06:30', { stats: { distanceKm: 5.4, peakBpm: 74, waterConsumedMl: 0 } }))
    const button = screen.getByRole('button', { name: 'Retour au camp' })
    const route = screen.getByText(/Retour au camp : 5,4 km, environ 41 min avec QrX16/)
    expect(route).not.toBeVisible()
    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(route).toBeVisible()
    await user.click(button)
    expect(route).not.toBeVisible()
  })

  it('stills the chevron in fatigue mode', async () => {
    window.localStorage.setItem(COMFORT_STORAGE_KEY, 'true')
    const { panel } = await openPanel(stateAt('06:30'))
    expect(panel).toHaveAttribute('data-calm', 'true')
  })
})
