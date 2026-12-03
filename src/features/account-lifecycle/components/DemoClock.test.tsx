import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DAY_MS, HOUR_MS } from '../config.ts'
import { formatDateTime } from '../format.ts'
import { NOW } from '../../../test/lifecycle-fixtures.ts'
import { DemoClock } from './DemoClock.tsx'

function renderClock() {
  const onAdvance = vi.fn<(ms: number) => void>()
  const onReset = vi.fn<() => void>()
  render(<DemoClock now={NOW} onAdvance={onAdvance} onReset={onReset} />)
  return { onAdvance, onReset }
}

describe('DemoClock', () => {
  it('shows the simulated time in a time element', () => {
    renderClock()

    const time = screen.getByText(formatDateTime(NOW))
    expect(time.tagName).toBe('TIME')
    expect(time).toHaveAttribute('dateTime', new Date(NOW).toISOString())
  })

  it('explains that the clock shows scheduled reminders and closures', () => {
    renderClock()

    expect(screen.getByText(/rappels et fermetures programmées/)).toBeInTheDocument()
  })

  it.each([
    ['+1 heure', HOUR_MS],
    ['+1 jour', DAY_MS],
    ['+3 jours', 3 * DAY_MS],
  ])('calls onAdvance with the matching duration for %s', async (label, ms) => {
    const user = userEvent.setup()
    const { onAdvance } = renderClock()

    await user.click(screen.getByRole('button', { name: label }))

    expect(onAdvance).toHaveBeenCalledOnce()
    expect(onAdvance).toHaveBeenCalledWith(ms)
  })

  it('calls onReset from the "Revenir au présent" button', async () => {
    const user = userEvent.setup()
    const { onReset, onAdvance } = renderClock()

    await user.click(screen.getByRole('button', { name: 'Revenir au présent' }))

    expect(onReset).toHaveBeenCalledOnce()
    expect(onAdvance).not.toHaveBeenCalled()
  })
})
