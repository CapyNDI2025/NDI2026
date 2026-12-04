import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ShellNav, type ShellPage } from './ShellNav.tsx'

const TARGETS: readonly (readonly [ShellPage, string, string])[] = [
  ['cockpit', 'Cockpit', '/'],
  ['acces', 'Accès expédition', '/acces'],
  ['equipement', 'Équipement', '/decathlon'],
  ['log', 'Journal', '/log'],
]

describe('ShellNav', () => {
  it('exposes a labelled navigation with all main expedition links', () => {
    render(<ShellNav current="cockpit" />)

    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument()
    expect(screen.getAllByRole('link')).toHaveLength(4)
  })

  it.each(TARGETS)('links %s to its route', (_page, label, href) => {
    render(<ShellNav current="cockpit" />)

    expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', href)
  })

  it.each(TARGETS)('marks only %s as current when it is the current page', (page, label) => {
    render(<ShellNav current={page} />)

    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName(label)
    expect(screen.getAllByRole('link', { current: false })).toHaveLength(3)
  })

  it('never links to the team-only views', () => {
    render(<ShellNav current="log" />)

    const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'))
    expect(hrefs).not.toContain('/hq')
    expect(hrefs).not.toContain('/montre')
  })
})
