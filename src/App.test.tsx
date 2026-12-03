import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App.tsx'
import type { LifecycleClient } from './features/account-lifecycle/client.ts'
import { readSession } from './features/account-lifecycle/session.ts'
import { ADMIN, makeState, NOW } from './test/lifecycle-fixtures.ts'

/** Seuls le chargement et l'abonnement servent ici : aucune action n'est envoyée. */
function stubClient(subscribe: LifecycleClient['subscribe'] = () => () => undefined): LifecycleClient {
  return { load: () => Promise.resolve({ state: makeState(), now: NOW }), subscribe } as LifecycleClient
}

const crash: LifecycleClient['subscribe'] = () => {
  throw new Error('Flux temps réel indisponible')
}

describe('App', () => {
  afterEach(() => {
    sessionStorage.clear()
    localStorage.clear()
  })

  it('renders the shell, the title and the account lifecycle', async () => {
    render(<App client={stubClient()} />)

    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Jour 1 → Dernier jour' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
  })

  it('keeps the demo session in the tab storage', async () => {
    const user = userEvent.setup()
    render(<App client={stubClient()} />)

    await user.click(await screen.findByRole('button', { name: /Camille Durand/ }))
    expect(readSession(sessionStorage)).toEqual({ userId: ADMIN.id })
    await user.click(screen.getByRole('button', { name: 'Changer de compte' }))
    expect(readSession(sessionStorage)).toBeNull()
  })

  it('toggles the comfort mode from the header', async () => {
    const user = userEvent.setup()
    render(<App client={stubClient()} />)

    const toggle = screen.getByRole('button', { name: 'Mode fatigue' })
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
  })

  it('isolates a crashing account lifecycle behind its error boundary', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(<App client={stubClient(crash)} />)

    expect(await screen.findByText('Erreur dans Accès expédition')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  })
})
