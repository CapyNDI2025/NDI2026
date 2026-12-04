import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SoundToggle } from './SoundToggle.tsx'

describe('SoundToggle', () => {
  it.each([false, true])('exposes the state %s through aria-pressed', (enabled) => {
    render(<SoundToggle enabled={enabled} onToggle={() => undefined} />)
    expect(screen.getByRole('button', { name: 'Sons' })).toHaveAttribute('aria-pressed', String(enabled))
  })

  it('calls back on click', async () => {
    const onToggle = vi.fn<() => void>()
    render(<SoundToggle enabled={false} onToggle={onToggle} />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Sons' }))
    expect(onToggle).toHaveBeenCalledOnce()
  })
})
