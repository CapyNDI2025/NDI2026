import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CurrentAccount } from '../features/account-lifecycle/identity/useCurrentAccount.ts'
import { ADMIN, LEAD, makeAccount } from '../test/lifecycle-fixtures.ts'
import { ShellNav, type ShellPage } from './ShellNav.tsx'

/** Le compte de l'onglet est piloté par le test : ni session, ni client, ni flux temps réel. */
const { useCurrentAccount } = vi.hoisted(() => ({ useCurrentAccount: vi.fn<() => CurrentAccount>() }))

vi.mock('../features/account-lifecycle/identity/useCurrentAccount.ts', () => ({ useCurrentAccount }))

const TARGETS: readonly (readonly [ShellPage, string, string])[] = [
  ['cockpit', 'Cockpit', '/'],
  ['voyage', 'Voyage', '/voyage'],
  ['montre', 'Montre', '/montre'],
  ['hq', 'QG', '/hq'],
  ['acces', 'Accès', '/acces'],
  ['equipement', 'Équipement', '/decathlon'],
  ['log', 'Journal', '/log'],
]

/** Clique « QG » depuis l'accueil et compte les `popstate` reçus par le routeur de `App`. */
function clickHq(init: MouseEventInit = {}): number {
  const onPop = vi.fn<() => void>()
  window.addEventListener('popstate', onPop)
  fireEvent.click(screen.getByRole('link', { name: 'QG' }), init)
  window.removeEventListener('popstate', onPop)
  return onPop.mock.calls.length
}

describe('ShellNav', () => {
  beforeEach(() => useCurrentAccount.mockReturnValue({ account: ADMIN, loading: false }))
  afterEach(() => window.history.pushState({}, '', '/'))

  it.each<[string, CurrentAccount]>([
    ['nobody is signed in', { account: null, loading: false }],
    ['the account of the session is still loading', { account: null, loading: true }],
    ['an expedition member is signed in', { account: makeAccount({ status: 'active' }), loading: false }],
    ['the expedition lead is signed in', { account: LEAD, loading: false }],
  ])('keeps the deploy log for the HQ administration when %s', (_when, current) => {
    useCurrentAccount.mockReturnValue(current)
    render(<ShellNav current="cockpit" />)

    expect(screen.queryByRole('link', { name: 'Journal' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('link')).toHaveLength(TARGETS.length - 1)
  })

  it('lists every cockpit screen to the HQ admin, in the order of the expedition story', () => {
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

  it('opens a screen without reloading the page on a plain click', () => {
    render(<ShellNav current="cockpit" />)

    expect(clickHq()).toBe(1)
    expect(window.location.pathname).toBe('/hq')
  })

  it('leaves Ctrl, Cmd, Shift, Alt and middle clicks to the browser', () => {
    render(<ShellNav current="cockpit" />)

    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
      expect(clickHq(init)).toBe(0)
    }
    expect(window.location.pathname).toBe('/')
  })
})
