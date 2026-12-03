import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createInitialPulseState } from '../defaults.ts'
import { WatchHudBar } from './WatchHudBar.tsx'

describe('WatchHudBar', () => {
  it('displays live watch pills and opens /montre on tap', async () => {
    const user = userEvent.setup()
    const onOpenWatch = vi.fn<() => void>()
    const state = createInitialPulseState('2026-12-03T12:00:00.000Z')

    render(<WatchHudBar state={state} onOpenWatch={onOpenWatch} />)

    expect(screen.getByText('74')).toBeInTheDocument()
    expect(screen.getByText('78%')).toBeInTheDocument()
    expect(screen.getByText('82%')).toBeInTheDocument()
    expect(screen.getByText('QG OK')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Ouvrir la montre NamibPulse X1' }))
    expect(onOpenWatch).toHaveBeenCalledTimes(1)
  })
})
