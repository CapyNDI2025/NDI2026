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
    expect(within(hud).getByText('QG OK')).toBeInTheDocument()

    await user.click(screen.getByText('QG OK'))
    expect(onOpenWatch).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Ouvrir la montre NamibPulse X1' }))
    expect(onOpenWatch).toHaveBeenCalledTimes(1)
  })

  it('flags an active alert', () => {
    render(<WatchHudBar state={triggerBreach(createInitialPulseState(NOW), 'thirst', NOW)} onOpenWatch={vi.fn<() => void>()} />)
    expect(screen.getByText('ALERTE')).toBeInTheDocument()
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
