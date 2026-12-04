import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { DecathlonPage } from './DecathlonPage.tsx'

describe('DecathlonPage opened from Léa’s pack', () => {
  afterEach(() => window.history.replaceState({}, '', '/'))

  it.each([
    ['velo', 'technical', /Vélo gravel SRAM Apex/],
    ['chaussettes', 'essential', /Chaussettes de sport hautes RS 100/],
    ['sac', 'backpack', /Sac à dos randonnée Quechua/],
  ])('preselects the %s article named in the address', (article, layout, heading) => {
    window.history.replaceState({}, '', `/decathlon?article=${article}&paquetage=water`)
    render(<DecathlonPage />)

    expect(screen.getByTestId('decathlon-view')).toHaveAttribute('data-layout', layout)
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Paquetage de Léa' })).toBeInTheDocument()
  })

  it('shows an imaginary expedition article without price or rating, linked to the HQ', () => {
    window.history.replaceState({}, '', '/decathlon?article=toyota')
    render(<DecathlonPage />)

    expect(screen.getByRole('heading', { level: 1, name: /Land Cruiser de ravitaillement/ })).toBeInTheDocument()
    expect(screen.getByText('Article imaginaire de l’expédition · ni prix ni note')).toBeInTheDocument()
    expect(screen.queryByText(/€/)).not.toBeInTheDocument()
    expect(screen.queryByText('Voir disponibilité magasin')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voir le tableau andon du QG' })).toHaveAttribute('href', '/hq')
  })

  it('preselects the frame advised for 176 cm instead of the first size', () => {
    window.history.replaceState({}, '', '/decathlon?article=velo')
    render(<DecathlonPage />)

    expect(screen.getByText('176 cm → Taille M')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'M ★' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('writes the newly chosen article in the address', async () => {
    const user = userEvent.setup()
    window.history.replaceState({}, '', '/decathlon?article=velo')
    render(<DecathlonPage />)

    await user.click(screen.getByRole('button', { name: /Tente 2 Seconds/ }))
    expect(window.location.search).toBe('?article=tente')
  })

  it('keeps the preselected article through a round trip in easy reading', async () => {
    const user = userEvent.setup()
    window.history.replaceState({}, '', '/decathlon?article=velo')
    render(<DecathlonPage />)
    const view = screen.getByTestId('decathlon-view')

    await user.click(screen.getByRole('button', { name: /Lecture épurée/i }))
    expect(view).toHaveAttribute('data-reading-mode', 'easy')
    await user.click(screen.getByRole('button', { name: /Lecture/i }))
    expect(view).toHaveAttribute('data-reading-mode', 'standard')
    expect(view).toHaveAttribute('data-layout', 'technical')
    expect(screen.queryByRole('complementary', { name: 'Paquetage de Léa' })).not.toBeInTheDocument()
  })
})
