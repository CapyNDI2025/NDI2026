import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createInitialPulseState } from '../defaults.ts'
import { triggerBreach } from '../simulation.ts'
import { WatchHudBar } from './WatchHudBar.tsx'

const NOW = '2026-12-03T12:00:00.000Z'

describe('WatchHudBar', () => {
  it('reads every vital to assistive tech and opens /montre only from its own button', async () => {
    const user = userEvent.setup()
    const onOpenWatch = vi.fn<() => void>()
    const state = { ...createInitialPulseState(NOW), watch: { ...createInitialPulseState(NOW).watch, energyPct: 69.3 } }

    render(<WatchHudBar state={state} onOpenWatch={onOpenWatch} />)

    const hud = screen.getByRole('region', { name: 'Constantes NamibPulse X1' })
    expect(hud).toHaveTextContent('Pouls 74 BPM')
    expect(hud).toHaveTextContent('Eau 78 %')
    expect(hud).toHaveTextContent('Énergie 69 %')
    expect(hud).toHaveTextContent('QG : liaison établie')

    await user.click(within(hud).getByText('QG'))
    expect(onOpenWatch).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Ouvrir la montre NamibPulse X1' }))
    expect(onOpenWatch).toHaveBeenCalledTimes(1)
  })

  it('flags an active alert and tints the vital that caused it', () => {
    render(<WatchHudBar state={triggerBreach(createInitialPulseState(NOW), 'thirst', NOW)} onOpenWatch={vi.fn<() => void>()} />)
    expect(screen.getByText('Alerte')).toBeInTheDocument()
    expect(screen.getByText('Eau', { exact: false }).closest('[data-tone]')).toHaveAttribute('data-tone', 'danger')
  })

  it('only makes the heart beat when the pulse races', () => {
    const base = createInitialPulseState(NOW)
    const { container, rerender } = render(<WatchHudBar state={base} onOpenWatch={vi.fn<() => void>()} />)
    const heartClass = (): string => container.querySelector('[data-tone] > span')?.className ?? ''
    const calm = heartClass()

    rerender(<WatchHudBar state={{ ...base, watch: { ...base.watch, bpm: 120 } }} onOpenWatch={vi.fn<() => void>()} />)

    expect(heartClass()).not.toBe(calm)
  })

  it.each([
    { bpm: 110, hydrationPct: 40, energyPct: 50, text: 'Pouls 110 BPMEau 40 %Énergie 50 %' },
    { bpm: 140, hydrationPct: 20, energyPct: 10, text: 'Pouls 140 BPMEau 20 %Énergie 10 %' },
  ])('shows warning and danger levels for $bpm BPM', ({ bpm, hydrationPct, energyPct, text }) => {
    const base = createInitialPulseState(NOW)
    render(<WatchHudBar state={{ ...base, watch: { ...base.watch, bpm, hydrationPct, energyPct } }} onOpenWatch={vi.fn<() => void>()} />)
    expect(screen.getByRole('region', { name: 'Constantes NamibPulse X1' })).toHaveTextContent(text)
  })
})
