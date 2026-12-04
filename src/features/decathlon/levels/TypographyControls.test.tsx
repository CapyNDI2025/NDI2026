import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { TypographyControls } from './TypographyControls.tsx'
import type { Typography } from './useTypography.ts'

function typography(step: number, airy: boolean): Typography {
  return {
    settings: { step, airy },
    percent: 100 + step * 15,
    style: {},
    increase: vi.fn<() => void>(),
    decrease: vi.fn<() => void>(),
    toggleAiry: vi.fn<() => void>(),
  }
}

describe('TypographyControls', () => {
  it('announces the default state and disables only the decrease button', async () => {
    const user = userEvent.setup()
    const settings = typography(0, false)
    render(<TypographyControls typography={settings} />)

    expect(screen.getByRole('status')).toHaveTextContent('Taille du texte 100 % · interligne standard')
    expect(screen.getByRole('button', { name: 'Réduire la taille du texte' })).toHaveAttribute('aria-disabled', 'true')
    await user.click(screen.getByRole('button', { name: 'Agrandir la taille du texte' }))
    await user.click(screen.getByRole('button', { name: 'Réduire la taille du texte' }))
    await user.click(screen.getByRole('button', { name: 'Interligne aéré' }))
    expect(settings.increase).toHaveBeenCalledOnce()
    expect(settings.decrease).toHaveBeenCalledOnce()
    expect(settings.toggleAiry).toHaveBeenCalledOnce()
  })

  it('reflects the largest size and the airy spacing', () => {
    render(<TypographyControls typography={typography(2, true)} />)

    expect(screen.getByRole('group', { name: 'Ajustement typographique' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Taille du texte 130 % · interligne aéré')
    expect(screen.getByRole('button', { name: 'Agrandir la taille du texte' })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: 'Interligne aéré' })).toHaveAttribute('aria-pressed', 'true')
  })
})
