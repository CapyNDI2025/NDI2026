import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ADMIN, LEAD, makeAccount } from '../../test/lifecycle-fixtures.ts'
import type { CurrentAccount } from '../account-lifecycle/identity/useCurrentAccount.ts'
import { readSession } from '../account-lifecycle/session.ts'
import { VoyageGate } from './VoyageGate.tsx'

/** Le compte de l'onglet est piloté par le test : ni client, ni flux temps réel. */
const { useCurrentAccount } = vi.hoisted(() => ({ useCurrentAccount: vi.fn<() => CurrentAccount>() }))

vi.mock('../account-lifecycle/identity/useCurrentAccount.ts', () => ({ useCurrentAccount }))

function renderGate() {
  return render(
    <VoyageGate>
      <div id="contenu" tabIndex={-1}>
        Parcours de la traversée
      </div>
    </VoyageGate>,
  )
}

/** Comme le vrai hook : sans session, personne ; avec une session, son compte se charge. */
function followTabSession(): void {
  useCurrentAccount.mockImplementation(() => ({ account: null, loading: readSession(sessionStorage) !== null }))
}

describe('VoyageGate', () => {
  afterEach(() => {
    sessionStorage.clear()
    window.history.pushState({}, '', '/')
    vi.restoreAllMocks()
  })

  it.each<[string, CurrentAccount]>([
    ['Léa, an active member', { account: makeAccount({ status: 'active' }), loading: false }],
    ['a member during the notice of closure', { account: makeAccount({ status: 'closure_scheduled' }), loading: false }],
    ['the expedition lead', { account: LEAD, loading: false }],
    ['the HQ admin', { account: ADMIN, loading: false }],
    ['a session whose account is still loading', { account: null, loading: true }],
  ])('opens the journey to %s', (_who, current) => {
    useCurrentAccount.mockReturnValue(current)
    renderGate()

    expect(screen.getByText('Parcours de la traversée')).toBeVisible()
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
  })

  it.each([
    ['submitted', 'Demande en cours', "Ta demande est en cours d'examen par le QG", 'Suivre ma demande'],
    ['in_review', 'Demande en cours', "Ta demande est en cours d'examen par le QG", 'Suivre ma demande'],
    ['paused', 'Compte en pause', 'est en pause', 'Voir mon dossier'],
    ['rejected', 'Compte fermé', 'refusé ou fermé', 'Voir mon dossier'],
    ['closed', 'Compte fermé', 'refusé ou fermé', 'Voir mon dossier'],
  ] as const)('keeps a %s account on its file, without any demo shortcut', (status, title, message, link) => {
    useCurrentAccount.mockReturnValue({ account: makeAccount({ status }), loading: false })
    renderGate()

    expect(screen.getByRole('heading', { level: 1, name: title })).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent(message)
    expect(screen.getByRole('link', { name: link })).toHaveAttribute('href', '/acces')
    expect(screen.queryByRole('button', { name: /Explorer en démo/ })).not.toBeInTheDocument()
    expect(screen.queryByText('Parcours de la traversée')).not.toBeInTheDocument()
  })

  it('asks a guest for an expedition account and leads to /acces inside the app', async () => {
    const user = userEvent.setup()
    useCurrentAccount.mockReturnValue({ account: null, loading: false })
    renderGate()

    expect(screen.getByRole('status')).toHaveTextContent("Pour préparer une traversée, il faut un compte d'expédition validé par le QG.")
    await user.click(screen.getByRole('link', { name: "Créer mon compte d'expédition" }))
    expect(window.location.pathname).toBe('/acces')
  })

  it('signs the tab in as Léa Martin for the demo, then opens the journey with the focus on it', async () => {
    const user = userEvent.setup()
    followTabSession()
    renderGate()

    await user.click(screen.getByRole('button', { name: 'Explorer en démo avec Léa Martin' }))

    expect(readSession(sessionStorage)).toEqual({ userId: 'demo-member' })
    expect(screen.getByText('Parcours de la traversée')).toHaveFocus()
  })

  it('stays on the guest card when the tab refuses to keep the demo session', async () => {
    const user = userEvent.setup()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    followTabSession()
    renderGate()

    await user.click(screen.getByRole('button', { name: 'Explorer en démo avec Léa Martin' }))

    expect(screen.getByRole('button', { name: 'Explorer en démo avec Léa Martin' })).toBeVisible()
  })
})
