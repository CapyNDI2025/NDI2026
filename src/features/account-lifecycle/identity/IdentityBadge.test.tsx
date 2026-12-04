import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { fakeStorage } from '../../../test/fake-storage.ts'
import { ADMIN, makeAccount, makeRequest } from '../../../test/lifecycle-fixtures.ts'
import { CurrentIdentity, IdentityBadge } from './IdentityBadge.tsx'
import type { SignedInUser } from './visitor.ts'

const LEA = makeAccount({ id: 'demo-member', status: 'active' })
const NOE = makeAccount({ id: 'demo-pending', request: makeRequest({ fullName: 'Noé Petit', expeditionRole: 'scientist' }) })

describe('IdentityBadge', () => {
  afterEach(() => window.history.pushState({}, '', '/'))

  it.each<[SignedInUser, string, string, string, string]>([
    [LEA, 'Léa Martin', 'Explorateur ou exploratrice', 'Compte actif', 'ok'],
    [NOE, 'Noé Petit', 'Scientifique', 'En attente de prise en charge', 'info'],
    [ADMIN, 'Camille Durand', 'QG : administration', 'En service', 'ok'],
  ])('shows the name, the role and the status of %#, with a link to the account', (account, name, role, status, tone) => {
    render(<IdentityBadge account={account} loading={false} />)

    const badge = within(screen.getByRole('region', { name: 'Compte connecté' }))
    expect(badge.getByText(name)).toBeInTheDocument()
    expect(badge.getByText(role)).toBeInTheDocument()
    expect(badge.getByText(status)).toHaveAttribute('data-tone', tone)
    expect(badge.getByRole('link', { name: 'Mon compte' })).toHaveAttribute('href', '/acces')
  })

  it('offers to sign in when nobody is connected', () => {
    render(<IdentityBadge account={null} loading={false} />)

    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/acces')
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  it.each<[string, SignedInUser | null]>([
    ['Mon compte', LEA],
    ['Se connecter', null],
  ])('opens the access page without reloading, from « %s »', async (name, account) => {
    render(<IdentityBadge account={account} loading={false} />)

    await userEvent.setup().click(screen.getByRole('link', { name }))
    expect(window.location.pathname).toBe('/acces')
  })

  it('stays quiet while the account loads', () => {
    render(<IdentityBadge account={null} loading />)

    expect(screen.getByText('Identification…')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})

describe('CurrentIdentity', () => {
  it('shows the account of the tab session', () => {
    render(<CurrentIdentity storage={fakeStorage()} />)

    expect(screen.getByRole('link', { name: 'Se connecter' })).toBeInTheDocument()
  })
})
