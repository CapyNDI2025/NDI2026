import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { NotFoundPage } from './NotFoundPage.tsx'

describe('NotFoundPage', () => {
  it("rappelle l'adresse inconnue et rouvre le cockpit et ses écrans réels", () => {
    const onNavigate = vi.fn<(path: string) => void>()
    render(<NotFoundPage pathname="/oasis" onNavigate={onNavigate} />)

    expect(screen.getByRole('heading', { level: 1, name: 'Écran introuvable' })).toBeVisible()
    expect(screen.getByText('/oasis')).toBeVisible()
    const screens = within(screen.getByRole('list', { name: 'Écrans du cockpit' })).getAllByRole('link')
    expect(screens.map((link) => link.getAttribute('href'))).toEqual(['/voyage', '/montre', '/hq', '/acces', '/decathlon'])

    fireEvent.click(screen.getByRole('link', { name: 'Retour au cockpit' }))
    expect(onNavigate).toHaveBeenCalledWith('/')
  })
})
