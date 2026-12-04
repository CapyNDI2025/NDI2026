import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInitialPulseState } from '../defaults.ts'
import { triggerBreach } from '../simulation.ts'
import { PULSE_STORAGE_KEY } from '../store.ts'
import { StarCommandLiveView } from './StarCommandLiveView.tsx'

describe('StarCommandLiveView', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => window.localStorage.clear())

  it('displays live NamibPulse X1 telemetry and navigates to / and /montre', async () => {
    const user = userEvent.setup()
    const onNavigate = vi.fn<(path: string) => void>()

    render(<StarCommandLiveView onNavigate={onNavigate} />)

    expect(screen.getByRole('heading', { level: 1, name: /Star Command/ })).toBeInTheDocument()
    expect(screen.getByText('NOMINAL')).toBeInTheDocument()
    expect(screen.getByText('Progression arbre : 1 / 6')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Alertes de Léa' })).toBeInTheDocument()

    const alertState = triggerBreach(createInitialPulseState('2026-12-03T12:00:00.000Z'), 'stress', '2026-12-03T12:00:00.000Z')
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: PULSE_STORAGE_KEY, newValue: JSON.stringify(alertState) }))
    })
    expect(screen.getByText('144 BPM')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Voyage (/)' }))
    await user.click(screen.getByRole('button', { name: 'Montre (/montre)' }))
    expect(onNavigate).toHaveBeenCalledWith('/')
    expect(onNavigate).toHaveBeenCalledWith('/montre')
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
