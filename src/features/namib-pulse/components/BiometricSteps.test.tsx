import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createInitialPulseState } from '../defaults.ts'
import { HydrationEnergyStep, RaidVictoryStep, StressLockStep } from './BiometricSteps.tsx'

describe('BiometricSteps', () => {
  it('toggles guided breathing recovery on StressLockStep', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn<(active: boolean) => void>()

    const { rerender } = render(<StressLockStep bpm={142} breathing={false} onToggleBreathing={onToggle} />)
    expect(screen.getByText('142 BPM')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Respirer calmement' }))
    expect(onToggle).toHaveBeenCalledWith(true)
    expect(screen.getByText('Descendez sous 100 BPM pour déverrouiller la suite.')).toBeInTheDocument()

    rerender(<StressLockStep bpm={128} breathing onToggleBreathing={onToggle} />)
    expect(screen.getByText('Inspirez')).toBeInTheDocument()
    expect(screen.getByText('Expirez')).toBeInTheDocument()
    expect(screen.getByText('Inspirez quand l’anneau grandit, expirez quand il se resserre.')).toBeInTheDocument()

    rerender(<StressLockStep bpm={92} breathing onToggleBreathing={onToggle} />)
    expect(screen.getByText('Pouls calme')).toBeInTheDocument()
    expect(screen.getByText('Rythme cardiaque stabilisé !')).toBeInTheDocument()
  })

  it('triggers drinking and eating recovery on HydrationEnergyStep', async () => {
    const user = userEvent.setup()
    const onDrink = vi.fn<() => void>()
    const onEat = vi.fn<() => void>()

    render(
      <HydrationEnergyStep hydrationPct={24} energyPct={22} drinking={false} eating={false} onDrink={onDrink} onEat={onEat} />,
    )
    await user.click(screen.getByRole('button', { name: 'Boire 500 ml' }))
    await user.click(screen.getByRole('button', { name: 'Manger une ration' }))
    expect(onDrink).toHaveBeenCalledTimes(1)
    expect(onEat).toHaveBeenCalledTimes(1)
  })

  it('renders watch-generated metrics on RaidVictoryStep', () => {
    const base = createInitialPulseState('2026-12-03T12:00:00.000Z')
    render(<RaidVictoryStep state={{ ...base, stats: { distanceKm: 9, peakBpm: 142, waterConsumedMl: 500 } }} />)

    expect(screen.getByText('9 km')).toBeInTheDocument()
    expect(screen.getByText('142 BPM')).toBeInTheDocument()
    expect(screen.getByText('500 ml')).toBeInTheDocument()
  })
})
