import { render, screen } from '@testing-library/react'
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

  it('renders the explorer single-screen flow on /', () => {
    render(<App />)

    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Progression de la séquence du jour' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /1\. Bilan santé matinal/ })).toBeInTheDocument()
  })

  it('renders the Star Command HQ view on /hq', () => {
    window.history.pushState({}, '', '/hq')
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: /Star Command/ })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Simulateur d’événements' })).toBeInTheDocument()
  })

  it('renders the access journey on /acces, connected through the browser client', () => {
    window.history.pushState({}, '', '/acces')
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: 'Jour 1 → Dernier jour' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Connexion au QG…')
    expect(connectBrowserClient).toHaveBeenCalledOnce()
  })
})
