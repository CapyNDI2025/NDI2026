import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AppShell } from './AppShell.tsx'

describe('AppShell', () => {
  it('exposes banner, main and contentinfo landmarks', () => {
    render(<AppShell>Contenu</AppShell>)

    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveAttribute('id', 'contenu')
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Nuit de l\'Info 2026')
  })

  it('provides a skip link targeting the main content', () => {
    render(<AppShell>Contenu</AppShell>)

    expect(screen.getByRole('link', { name: 'Aller au contenu' })).toHaveAttribute('href', '#contenu')
  })

  it('renders the application name and tagline in the header', () => {
    render(<AppShell>Contenu</AppShell>)

    expect(screen.getByRole('banner')).toHaveTextContent('Cockpit d\'expédition')
    expect(screen.getByRole('banner')).toHaveTextContent('conditions extrêmes')
  })

  it('renders header actions and children', () => {
    render(
      <AppShell headerActions={<button type="button">Action</button>}>
        <h1>Titre</h1>
      </AppShell>,
    )

    expect(screen.getByRole('banner')).toContainElement(screen.getByRole('button', { name: 'Action' }))
    expect(screen.getByRole('main')).toContainElement(screen.getByRole('heading', { name: 'Titre' }))
  })

  it('omits the actions area when none is given', () => {
    render(<AppShell>Contenu</AppShell>)

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
