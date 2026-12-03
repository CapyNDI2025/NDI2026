import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.tsx'
import type { LifecycleClient } from './features/account-lifecycle/client.ts'

/** Connexion jamais établie : la page d'accès reste sur son statut de connexion. */
const { connectBrowserClient } = vi.hoisted(() => ({
  connectBrowserClient: vi.fn<() => Promise<LifecycleClient>>(() => new Promise(() => undefined)),
}))

vi.mock('./features/account-lifecycle/create-client.ts', () => ({ connectBrowserClient }))

describe('App', () => {
  beforeEach(() => window.localStorage.clear())

  afterEach(() => {
    window.history.pushState({}, '', '/')
    window.localStorage.clear()
  })

  it('renders the NamibPulse S-curve journey on / and navigates to /montre', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Arbre du voyage' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Ouvrir la montre NamibPulse X1' }))
    expect(screen.getByRole('heading', { level: 1, name: 'NamibPulse X1' })).toBeInTheDocument()
  })

  it('renders the lightweight Star Command view on /hq', () => {
    window.history.pushState({}, '', '/hq')
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: /Star Command — NamibPulse X1/ })).toBeInTheDocument()
  })

  it('renders the access journey on /acces, connected through the browser client', () => {
    window.history.pushState({}, '', '/acces')
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: 'Jour 1 → Dernier jour' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Connexion au QG…')
    expect(connectBrowserClient).toHaveBeenCalledOnce()
  })
})
