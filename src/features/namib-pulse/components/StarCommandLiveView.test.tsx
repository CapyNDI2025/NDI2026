import { act, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInitialPulseState } from '../defaults.ts'
import { triggerBreach } from '../simulation.ts'
import { PULSE_STORAGE_KEY } from '../store.ts'
import { StarCommandLiveView } from './StarCommandLiveView.tsx'

describe('StarCommandLiveView', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => window.localStorage.clear())

  it('displays live NamibPulse X1 telemetry inside the shared cockpit shell, QG being the current page', () => {
    render(<StarCommandLiveView onNavigate={vi.fn<(path: string) => void>()} connect={() => new Promise(() => undefined)} />)

    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('QG')
    expect(within(screen.getByRole('main')).getByRole('heading', { level: 1, name: /Star Command/ })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: "L'équipe de l'expédition" })).toBeInTheDocument()
    expect(screen.getByText('NOMINAL')).toBeInTheDocument()
    expect(screen.getByText('Progression arbre : 1 / 6')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Alertes de Léa' })).toBeInTheDocument()

    const alertState = triggerBreach(createInitialPulseState('2026-12-03T12:00:00.000Z'), 'stress', '2026-12-03T12:00:00.000Z')
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: PULSE_STORAGE_KEY, newValue: JSON.stringify(alertState) }))
    })
    expect(screen.getByText('144 BPM')).toBeInTheDocument()
  })

  it('shows the telemetry alone without a lifecycle client', () => {
    render(<StarCommandLiveView onNavigate={vi.fn<(path: string) => void>()} />)

    expect(screen.queryByRole('region', { name: "L'équipe de l'expédition" })).not.toBeInTheDocument()
  })

  it('places the satellite link it is given inside the page', () => {
    render(<StarCommandLiveView onNavigate={vi.fn<(path: string) => void>()} liaison={<p>Liaison satellite</p>} />)

    expect(within(screen.getByRole('main')).getByText('Liaison satellite')).toBeInTheDocument()
  })

  it.each([
    [{ deadMan: { active: true, secondsRemaining: 0, sosDispatched: true } }, 'SOS TRANSMIS'],
    [{ deadMan: { active: true, secondsRemaining: 12, sosDispatched: false } }, 'VIE 12s'],
    [{ unlockedIndex: 6 }, 'Étape active : Hélisurface'],
  ])('reads %o from the watch as « %s »', (patch, text) => {
    window.localStorage.setItem(PULSE_STORAGE_KEY, JSON.stringify({ ...createInitialPulseState(), ...patch }))

    render(<StarCommandLiveView onNavigate={vi.fn<(path: string) => void>()} />)

    expect(screen.getByText(text)).toBeInTheDocument()
  })
})
