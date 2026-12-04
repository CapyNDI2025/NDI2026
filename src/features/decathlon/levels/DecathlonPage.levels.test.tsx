import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { DecathlonPage } from '../DecathlonPage.tsx'
import { TYPOGRAPHY_STORAGE_KEY } from './useTypography.ts'

describe('DecathlonPage levels', () => {
  afterEach(() => {
    window.history.replaceState({}, '', '/')
    window.localStorage.clear()
  })

  it('gives the gravel its geometry and second life, the socks only their own second life', async () => {
    const user = userEvent.setup()
    render(<DecathlonPage />)

    expect(screen.getByRole('heading', { name: /Seconde vie des chaussettes/ })).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Gravel Van Rysel AF/i }))
    expect(screen.getByRole('table', { name: /Cotes du Van Rysel/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Seconde vie du gravel/ })).toBeInTheDocument()
  })

  it('keeps the text setting across a remount, in easy reading too', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<DecathlonPage />)

    await user.click(screen.getByRole('button', { name: 'Agrandir la taille du texte' }))
    expect(window.localStorage.getItem(TYPOGRAPHY_STORAGE_KEY)).toBe('1:0')
    unmount()

    render(<DecathlonPage />)
    await user.click(screen.getByRole('button', { name: /Lecture épurée/i }))
    expect(screen.getByText(/Taille du texte 115 %/)).toBeInTheDocument()
    expect(screen.queryByTestId('second-life')).not.toBeInTheDocument()
  })
})
