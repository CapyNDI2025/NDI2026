import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CurrentAccount } from '../features/account-lifecycle/identity/useCurrentAccount.ts'
import cockpit from '../features/cockpit/CockpitHome.module.css'
import { ADMIN, LEAD, makeAccount } from '../test/lifecycle-fixtures.ts'
import { AdminOnly } from './AdminOnly.tsx'

/** Le compte de l'onglet est piloté par le test : ni session, ni client, ni flux temps réel. */
const { useCurrentAccount } = vi.hoisted(() => ({ useCurrentAccount: vi.fn<() => CurrentAccount>() }))

vi.mock('../features/account-lifecycle/identity/useCurrentAccount.ts', () => ({ useCurrentAccount }))

const TITLE = "Journal réservé à l'administration du QG"

function renderGuard(current: CurrentAccount): void {
  useCurrentAccount.mockReturnValue(current)
  render(
    <AdminOnly current="log" title={TITLE}>
      <p>Journal des déploiements</p>
    </AdminOnly>,
  )
}

describe('AdminOnly', () => {
  it('opens the screen to the HQ admin', () => {
    renderGuard({ account: ADMIN, loading: false })

    expect(screen.getByText('Journal des déploiements')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: TITLE })).not.toBeInTheDocument()
  })

  it.each<[string, CurrentAccount]>([
    ['nobody is signed in', { account: null, loading: false }],
    ['an expedition member is signed in', { account: makeAccount({ status: 'active' }), loading: false }],
    ['the expedition lead is signed in', { account: LEAD, loading: false }],
  ])('shows the reserved card in the common shell when %s', (_when, current) => {
    renderGuard(current)

    expect(screen.queryByText('Journal des déploiements')).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: TITLE })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: TITLE })).toHaveClass(String(cockpit.title))
    expect(screen.getByRole('link', { name: 'Se connecter au QG' })).toHaveAttribute('href', '/acces')
    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument()
  })

  it('announces the access check while the account of the session loads, never a blank screen', () => {
    renderGuard({ account: null, loading: true })

    expect(screen.getByRole('status')).toHaveTextContent('Vérification de votre accès…')
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.queryByText('Journal des déploiements')).not.toBeInTheDocument()
  })
})
