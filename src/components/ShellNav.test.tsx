import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ShellNav, type ShellPage } from './ShellNav.tsx'

const TARGETS: readonly (readonly [ShellPage, string, string])[] = [
  ['cockpit', 'Cockpit', '/'],
  ['voyage', 'Voyage', '/voyage'],
  ['montre', 'Montre', '/montre'],
  ['hq', 'QG', '/hq'],
  ['acces', 'Accès', '/acces'],
  ['equipement', 'Équipement', '/decathlon'],
  ['log', 'Journal', '/log'],
]

describe('ShellNav', () => {
  it('lists every cockpit screen in the order of the expedition story', () => {
    render(<ShellNav current="cockpit" />)

    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument()
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(TARGETS.map(([, label]) => label))
  })

  it.each(TARGETS)('links %s to its route', (_page, label, href) => {
    render(<ShellNav current="cockpit" />)

    expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', href)
  })

  it.each(TARGETS)('marks only %s as current when it is the current page', (page, label) => {
    render(<ShellNav current={page} />)

    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName(label)
    expect(screen.getAllByRole('link', { current: false })).toHaveLength(TARGETS.length - 1)
  })
})
