import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ComfortToggle } from './ComfortToggle.tsx'

describe('ComfortToggle', () => {
  it.each([true, false])('reflects enabled=%s in aria-pressed', (enabled) => {
    render(<ComfortToggle enabled={enabled} onToggle={vi.fn<() => void>()} />)
    expect(screen.getByRole('button', { name: 'Mode fatigue' })).toHaveAttribute('aria-pressed', String(enabled))
  })

  it('hides the icon from assistive tech and calls onToggle on click', async () => {
    const onToggle = vi.fn<() => void>()
    render(<ComfortToggle enabled={false} onToggle={onToggle} />)
    const button = screen.getByRole('button', { name: 'Mode fatigue' })
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    await userEvent.click(button)
    expect(onToggle).toHaveBeenCalledTimes(1)
  })
})
