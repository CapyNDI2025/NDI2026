import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axisLink } from '../../test/cockpit.ts'
import { ADMIN, makeAccount } from '../../test/lifecycle-fixtures.ts'
import type { CurrentAccount } from '../account-lifecycle/identity/useCurrentAccount.ts'
import { CockpitRoute } from './CockpitRoute.tsx'

/** Le compte de l'onglet est piloté par le test : ni session, ni client, ni flux temps réel. */
const { useCurrentAccount } = vi.hoisted(() => ({ useCurrentAccount: vi.fn<() => CurrentAccount>() }))

vi.mock('../account-lifecycle/identity/useCurrentAccount.ts', () => ({ useCurrentAccount }))

describe('CockpitRoute', () => {
  beforeEach(() => localStorage.clear())

  it.each<[string, CurrentAccount]>([
    ['nobody is signed in', { account: null, loading: false }],
    ['the account of the session is still loading', { account: null, loading: true }],
  ])('welcomes a guest when %s, never a blank screen', (_when, current) => {
    useCurrentAccount.mockReturnValue(current)
    render(<CockpitRoute onNavigate={vi.fn<(path: string) => void>()} />)

    expect(screen.getByText('Léa marche, le QG veille.')).toBeVisible()
  })

  it.each([
    ['Léa, an active member', makeAccount({ id: 'demo-member', status: 'active' }), 'Bonjour Léa Martin', '/voyage'],
    ['Camille, the HQ admin', ADMIN, 'Bonjour Camille Durand', '/hq'],
  ])('greets %s and leads to her screen', (_who, account, greeting, target) => {
    const onNavigate = vi.fn<(path: string) => void>()
    useCurrentAccount.mockReturnValue({ account, loading: false })
    render(<CockpitRoute onNavigate={onNavigate} />)

    expect(screen.getByText(greeting)).toBeVisible()
    fireEvent.click(axisLink(target))
    expect(onNavigate).toHaveBeenCalledWith(target)
  })

  it.each([
    ['refused', 'rejected', 'Voir mon dossier', '/acces'],
    ['closed', 'closed', 'Voir mon dossier', '/acces'],
    ['closing soon', 'closure_scheduled', 'Reprendre ma traversée', '/voyage'],
  ] as const)('leads a %s account to its next step, not to a journey it no longer has', (_state, status, label, target) => {
    useCurrentAccount.mockReturnValue({ account: makeAccount({ status }), loading: false })
    render(<CockpitRoute onNavigate={vi.fn<(path: string) => void>()} />)

    expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', target)
  })
})
