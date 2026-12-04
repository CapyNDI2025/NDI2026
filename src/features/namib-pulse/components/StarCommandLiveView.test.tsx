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
})
