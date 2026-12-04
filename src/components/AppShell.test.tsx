import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AppShell } from './AppShell.tsx'
import styles from './AppShell.module.css'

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

  it.each([
    [undefined, String(styles.main)],
    ['page', String(styles.main)],
    ['immersive', String(styles.immersive)],
  ] as const)('lays the main content out as %s', (layout, className) => {
    render(<AppShell layout={layout}>Contenu</AppShell>)

    expect(screen.getByRole('main')).toHaveClass(className)
  })

  it('always offers the shared shortcuts and sound actions, after the page ones', () => {
    render(<AppShell headerActions={<button type="button">Action</button>}>Contenu</AppShell>)

    const names = screen.getAllByRole('button').map((button) => button.getAttribute('title') ?? button.textContent)
    expect(names).toEqual(['Action', 'Raccourcis clavier (?)', 'Sons'])
    expect(screen.getByRole('button', { name: 'Sons' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('renders the main navigation with the current page when given', () => {
    render(<AppShell current="log">Contenu</AppShell>)

    const nav = screen.getByRole('navigation', { name: 'Navigation principale' })
    expect(screen.getByRole('banner')).toContainElement(nav)
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Journal')
  })

  it('omits the main navigation when no current page is given', () => {
    render(<AppShell>Contenu</AppShell>)

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('shows the account of the tab session in the header by default', () => {
    render(<AppShell>Contenu</AppShell>)

    expect(screen.getByRole('banner')).toContainElement(screen.getByRole('link', { name: 'Se connecter' }))
  })

  it('renders the identity given by the page instead', () => {
    render(<AppShell identity={<p>Léa Martin</p>}>Contenu</AppShell>)

    expect(screen.getByRole('banner')).toHaveTextContent('Léa Martin')
    expect(screen.queryByRole('link', { name: 'Se connecter' })).not.toBeInTheDocument()
  })
})
