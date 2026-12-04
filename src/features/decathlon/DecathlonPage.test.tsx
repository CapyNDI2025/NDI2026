import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DecathlonPage } from './DecathlonPage.tsx'

describe('DecathlonPage', () => {
  afterEach(() => {
    window.history.replaceState({}, '', '/')
    window.localStorage.clear()
  })

  it('offers the fatigue mode in the header, like the other screens', async () => {
    const user = userEvent.setup()
    render(<DecathlonPage />)
    const toggle = screen.getByRole('button', { name: 'Mode fatigue' })

    await user.click(toggle)

    expect(toggle).toHaveAttribute('aria-pressed', 'true')
  })

  it('starts in light theme with expert level by default and never mentions AI in the UI', () => {
    render(<DecathlonPage />)

    const view = screen.getByTestId('decathlon-view')
    expect(view).toHaveAttribute('data-theme', 'light')
    expect(view).toHaveAttribute('data-expertise', 'expert')
    expect(view).toHaveAttribute('data-simplify-step', '0')
    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument()
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Équipement')
    expect(screen.queryByText(/\bIA\b/)).not.toBeInTheDocument()
  })

  it('switches layout and features between essential socks and technical gravel bike', async () => {
    const user = userEvent.setup()
    render(<DecathlonPage />)

    const container = screen.getByTestId('decathlon-view')
    expect(container).toHaveAttribute('data-layout', 'essential')
    expect(screen.getByRole('heading', { level: 1, name: /Chaussettes de sport hautes RS 100/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /3 lots \(9 paires\)/i }))
    expect(screen.getByText(/11,97 €/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Gravel Van Rysel AF/i }))
    expect(container).toHaveAttribute('data-layout', 'technical')
    expect(screen.getByRole('heading', { level: 1, name: /Vélo gravel SRAM Apex/i })).toBeInTheDocument()
    expect(screen.getByRole('tablist')).toBeInTheDocument()
  })

  it('updates recommended bike frame size from the interactive height slider', async () => {
    const user = userEvent.setup()
    render(<DecathlonPage />)

    await user.click(screen.getByRole('button', { name: /Gravel Van Rysel AF/i }))
    const slider = screen.getByRole('slider', { name: /Taille du cycliste/i })
    fireEvent.change(slider, { target: { value: '185' } })

    expect(screen.getByText(/185 cm → Taille L/i)).toBeInTheDocument()
  })

  it('morphs UI in easy reading mode and hides secondary clutter', async () => {
    const user = userEvent.setup()
    render(<DecathlonPage />)

    const container = screen.getByTestId('decathlon-view')
    expect(container).toHaveAttribute('data-reading-mode', 'standard')
    expect(screen.getByTestId('secondary-modules')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Lecture épurée/i }))
    expect(container).toHaveAttribute('data-reading-mode', 'easy')
    expect(screen.queryByTestId('secondary-modules')).not.toBeInTheDocument()
  })

  it('allows repeated text simplification without limit and resetting back to normal', async () => {
    const user = userEvent.setup()
    render(<DecathlonPage />)

    await user.click(screen.getByRole('button', { name: /Gravel Van Rysel AF/i }))
    const view = screen.getByTestId('decathlon-view')
    const simplifyBtn = screen.getByRole('button', { name: /Simplifier le texte/i })

    await user.click(simplifyBtn)
    await waitFor(() => expect(view).toHaveAttribute('data-simplify-step', '1'))

    await user.click(simplifyBtn)
    await waitFor(() => expect(view).toHaveAttribute('data-simplify-step', '2'))

    await user.click(simplifyBtn)
    await waitFor(() => expect(view).toHaveAttribute('data-simplify-step', '3'))

    await user.click(simplifyBtn)
    await waitFor(() => expect(view).toHaveAttribute('data-simplify-step', '4'))
    expect(screen.getByRole('heading', { level: 1 }).textContent?.toLowerCase()).toContain('gougougaga')
    expect(screen.getByTestId('product-pitch').textContent?.toLowerCase()).toContain('gougougaga')

    const resetBtn = screen.getByRole('button', { name: /Remettre normal/i })
    await user.click(resetBtn)
    expect(view).toHaveAttribute('data-simplify-step', '0')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Vélo gravel SRAM Apex/i)
    expect(screen.queryByRole('button', { name: /Remettre normal/i })).not.toBeInTheDocument()
  })

  it('supports helmet and tent imported from Decathlon with dedicated wear zones and shapes', async () => {
    const user = userEvent.setup()
    render(<DecathlonPage />)

    const view = screen.getByTestId('decathlon-view')

    await user.click(screen.getByRole('button', { name: /Casque RoadR 500/i }))
    expect(view).toHaveAttribute('data-wear-zone', 'head')
    expect(view).toHaveAttribute('data-shape', 'dome')
    expect(screen.getByRole('heading', { level: 1, name: /Casque vélo route Van Rysel RoadR 500/i })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Tente 2 Seconds/i }))
    expect(view).toHaveAttribute('data-wear-zone', 'camp')
    expect(view).toHaveAttribute('data-shape', 'shelter')
    expect(screen.getByRole('heading', { level: 1, name: /Tente Quechua 2 Seconds/i })).toBeInTheDocument()
  })

  it('searches products live via search bar and opens smartwatch and backpack pages', async () => {
    const user = userEvent.setup()
    render(<DecathlonPage />)

    const view = screen.getByTestId('decathlon-view')
    const search = screen.getByRole('searchbox', { name: /Rechercher un produit/i })

    await user.type(search, 'montre')
    expect(screen.queryByRole('button', { name: /Chaussettes RS 100/i })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Montre Kiprun GPS 900/i }))
    expect(view).toHaveAttribute('data-wear-zone', 'wrist')
    expect(view).toHaveAttribute('data-shape', 'dial')
    expect(view).toHaveAttribute('data-media-placement', 'side-left')

    await user.clear(search)
    await user.type(search, 'sac')
    await user.click(screen.getByRole('button', { name: /Sac Quechua 20L/i }))
    expect(view).toHaveAttribute('data-wear-zone', 'back')
    expect(view).toHaveAttribute('data-shape', 'pack')
    expect(view).toHaveAttribute('data-media-placement', 'side-right')

    await user.clear(search)
    await user.type(search, 'introuvable')
    expect(screen.getByText(/Aucun produit trouvé/i)).toBeInTheDocument()
  })

  it('prevents XSS payloads in search input and secures external links with rel=noopener noreferrer', async () => {
    const user = userEvent.setup()
    const { container } = render(<DecathlonPage />)

    const search = screen.getByRole('searchbox', { name: /Rechercher un produit/i })
    await user.type(search, '<script>alert(1)</script>')
    expect(container.querySelector('script')).toBeNull()
    expect(screen.getByText(/Aucun produit trouvé/i)).toBeInTheDocument()

    await user.clear(search)
    await user.click(screen.getByRole('button', { name: /Gravel Van Rysel AF/i }))
    const externalLink = screen.getByRole('link', { name: /Pièces détachées/i })
    expect(externalLink).toHaveAttribute('target', '_blank')
    expect(externalLink).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('covers expertise switching, spec tabs, size selection and speech synthesis safely', async () => {
    const user = userEvent.setup()
    render(<DecathlonPage />)

    await user.click(screen.getByRole('button', { name: '39/42' }))
    await user.click(screen.getByRole('button', { name: /Débutant/i }))
    expect(screen.getByTestId('decathlon-view')).toHaveAttribute('data-expertise', 'debutant')
    expect(screen.getByText(/Glossaire simplifié/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Gravel Van Rysel AF/i }))
    await user.click(screen.getByRole('tab', { name: /Cadre Alu & Fourche Carbone/i }))
    expect(screen.getByRole('tabpanel')).toHaveTextContent(/fourche carbone/i)

    await user.click(screen.getByRole('button', { name: /Écouter/i }))
    expect(screen.getByRole('button', { name: /Écouter/i })).toBeInTheDocument()

    const speak = vi.fn<(utterance: SpeechSynthesisUtterance) => void>()
    const cancel = vi.fn<() => void>()
    const speech = { speaking: false, speak, cancel }
    class FakeUtterance {
      lang = ''
      readonly text: string
      constructor(text: string) {
        this.text = text
      }
    }
    vi.stubGlobal('speechSynthesis', speech)
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    try {
      await user.click(screen.getByRole('button', { name: /Écouter/i }))
      expect(speak).toHaveBeenCalledOnce()

      speech.speaking = true
      await user.click(screen.getByRole('button', { name: /Écouter/i }))
      expect(cancel).toHaveBeenCalledOnce()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('transforms visual shape, placement and color mood when switching item or color', async () => {
    const user = userEvent.setup()
    render(<DecathlonPage />)

    const view = screen.getByTestId('decathlon-view')
    expect(view).toHaveAttribute('data-wear-zone', 'feet')
    expect(view).toHaveAttribute('data-shape', 'soft')
    expect(view).toHaveAttribute('data-media-placement', 'bottom')
    expect(view).toHaveAttribute('data-surface-mood', 'frost')

    await user.click(screen.getByRole('button', { name: /noir fumé/i }))
    expect(view).toHaveAttribute('data-surface-mood', 'smoke')

    await user.click(screen.getByRole('button', { name: /Gravel Van Rysel AF/i }))
    expect(view).toHaveAttribute('data-wear-zone', 'ride')
    expect(view).toHaveAttribute('data-shape', 'angular')
    expect(view).toHaveAttribute('data-media-placement', 'hero-top')
    expect(view).toHaveAttribute('data-surface-mood', 'sand')
  })
})
