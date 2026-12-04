import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createInitialPulseState } from '../defaults.ts'
import { triggerBreach } from '../simulation.ts'
import { PULSE_STORAGE_KEY } from '../store.ts'
import { JourneyPathView } from './JourneyPathView.tsx'

describe('JourneyPathView', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  afterEach(() => {
    window.localStorage.clear()
  })

  it('renders S-curve nodes, validates a step without any confirmation and navigates to /montre', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const onNavigate = vi.fn<(path: string) => void>()

    render(<JourneyPathView onNavigate={onNavigate} />)

    expect(screen.getByText('Commencer')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sac 4x4 — verrouillé' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Camp — actif' }))
    await user.click(screen.getByRole('button', { name: /Panneaux solaires/i }))
    await user.click(screen.getByRole('button', { name: /Éolienne/i }))
    await user.click(screen.getByRole('button', { name: /Périmètre CH2019/i }))
    expect(screen.getByRole('status')).toHaveTextContent('Étape validée !')
    act(() => {
      vi.advanceTimersByTime(2000)
    })

    expect(screen.getByRole('button', { name: 'Camp — validé' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sac 4x4 — actif' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Ouvrir la montre NamibPulse X1' }))
    expect(onNavigate).toHaveBeenCalledWith('/montre')
    vi.useRealTimers()
  })

  it('shows the path inside the shared cockpit shell, Voyage being the current page', () => {
    render(<JourneyPathView onNavigate={vi.fn<(path: string) => void>()} />)

    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Voyage')
    expect(within(screen.getByRole('main')).getByRole('region', { name: 'Arbre du voyage' })).toBeInTheDocument()
  })

  it('scrolls the active node into view when the path is shown', () => {
    const scroll = vi.fn<(options?: ScrollIntoViewOptions) => void>()
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scroll })
    render(<JourneyPathView onNavigate={vi.fn<(path: string) => void>()} />)
    expect(scroll).toHaveBeenCalledTimes(1)
    expect(scroll.mock.contexts[0]).toBe(screen.getByRole('button', { name: 'Camp — actif' }))
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView')
  })

  it('reacts to remote threshold breaches and dead man switch slide confirmation', async () => {
    const user = userEvent.setup()
    render(<JourneyPathView onNavigate={vi.fn<(path: string) => void>()} />)

    const stress = triggerBreach(createInitialPulseState('2026-12-03T12:00:00.000Z'), 'stress', '2026-12-03T12:00:00.000Z')
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: PULSE_STORAGE_KEY, newValue: JSON.stringify(stress) }))
    })
    expect(screen.getByRole('alert')).toHaveTextContent('Pouls critique')
    await user.click(screen.getByRole('button', { name: 'Calmer mon pouls' }))
    expect(screen.getByRole('button', { name: 'Respirer calmement' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retour au parcours' }))

    const thirst = triggerBreach(createInitialPulseState('2026-12-03T12:00:00.000Z'), 'thirst', '2026-12-03T12:00:00.000Z')
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: PULSE_STORAGE_KEY, newValue: JSON.stringify(thirst) }))
    })
    await user.click(screen.getByRole('button', { name: 'Boire et manger' }))
    expect(screen.getByRole('region', { name: 'Cagnard' })).toBeInTheDocument()
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: PULSE_STORAGE_KEY, newValue: JSON.stringify(stress) }))
    })

    const dead = triggerBreach(stress, 'immobility', '2026-12-03T12:00:01.000Z')
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: PULSE_STORAGE_KEY, newValue: JSON.stringify(dead) }))
    })
    const slider = screen.getByRole('slider', { name: 'Tout va bien ? Glissez pour confirmer' })
    fireEvent.change(slider, { target: { value: '95' } })
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('raises the CH2019 snake alert from the camp environment panel', async () => {
    const user = userEvent.setup()
    render(<JourneyPathView onNavigate={vi.fn<(path: string) => void>()} />)
    await user.click(screen.getByText('Environnement du camp'))
    await user.click(screen.getByRole('button', { name: 'Simuler une détection' }))
    expect(screen.getByRole('alertdialog', { name: 'Vipère détectée (CH2019)' })).toBeInTheDocument()
  })
})
