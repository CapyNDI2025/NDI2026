import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.tsx'
import type { LifecycleClient } from './features/account-lifecycle/client.ts'
import { readSession, writeSession } from './features/account-lifecycle/session.ts'
import { axisLink } from './test/cockpit.ts'

/** Léa Martin connectée dans l'onglet : son compte se charge (le client ne répond jamais), le parcours reste affiché. */
const signInAsLea = (): void => writeSession(sessionStorage, { userId: 'demo-member' })

/** Connexion jamais établie : la page d'accès reste sur son statut de connexion. */
const { connectBrowserClient } = vi.hoisted(() => ({
  connectBrowserClient: vi.fn<() => Promise<LifecycleClient>>(() => new Promise(() => undefined)),
}))

vi.mock('./features/account-lifecycle/create-client.ts', () => ({ connectBrowserClient }))

describe('App', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
  })

  afterEach(() => {
    window.history.pushState({}, '', '/')
    window.localStorage.clear()
    window.sessionStorage.clear()
    vi.unstubAllGlobals()
  })

  it('opens the cockpit home on / and goes on to the journey of /voyage, from the top with the focus on its content', async () => {
    const user = userEvent.setup()
    signInAsLea()
    render(<App />)

    expect(screen.getByRole('link', { name: 'Cockpit' })).toHaveAttribute('aria-current', 'page')
    await user.click(axisLink('/voyage'))

    expect(window.location.pathname).toBe('/voyage')
    expect(screen.getByRole('region', { name: 'Arbre du voyage' })).toBeInTheDocument()
    expect(document.title).toBe('Voyage — NamibPulse')
    expect(screen.getByRole('main')).toHaveFocus()
    expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, left: 0, behavior: 'instant' })
  })

  it.each([
    ['/', 'Cockpit — NamibPulse'],
    ['/voyage', 'Voyage — NamibPulse'],
    ['/montre', 'Montre NamibPulse X1'],
    ['/hq', 'Star Command — QG'],
    ['/acces', 'Accès expédition'],
    ['/decathlon', 'Équipement — Decathlon'],
    ['/log', 'Journal des déploiements'],
    ['/oasis', 'Écran introuvable — NamibPulse'],
  ])('names the tab after the page on %s, without moving the scroll of a loaded page', (path, title) => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(() => new Promise(() => undefined)))
    window.history.pushState({}, '', path)
    render(<App />)

    expect(document.title).toBe(title)
    expect(window.scrollTo).not.toHaveBeenCalled()
  })

  it('renders the NamibPulse S-curve journey on /voyage and navigates to /montre', async () => {
    const user = userEvent.setup()
    signInAsLea()
    window.history.pushState({}, '', '/voyage')
    render(<App />)

    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Arbre du voyage' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Ouvrir la montre NamibPulse X1' }))
    expect(screen.getByRole('heading', { level: 1, name: 'NamibPulse X1' })).toBeInTheDocument()
  })

  it('asks for an expedition account on /voyage without a session, and opens the demo of Léa Martin', async () => {
    const user = userEvent.setup()
    window.history.pushState({}, '', '/voyage')
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: "Un compte d'expédition pour partir" })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: "Créer mon compte d'expédition" })).toHaveAttribute('href', '/acces')
    expect(screen.queryByRole('region', { name: 'Arbre du voyage' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Explorer en démo avec Léa Martin' }))
    expect(readSession(sessionStorage)).toEqual({ userId: 'demo-member' })
    expect(screen.getByRole('region', { name: 'Arbre du voyage' })).toBeInTheDocument()
  })

  it('renders Star Command on /hq, with the expedition team and the satellite link of the terminal', () => {
    const fetchFn = vi.fn<typeof fetch>(() => new Promise(() => undefined))
    vi.stubGlobal('fetch', fetchFn)
    window.history.pushState({}, '', '/hq')
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: /Star Command — NamibPulse X1/ })).toBeInTheDocument()
    expect(connectBrowserClient).toHaveBeenCalledOnce()
    expect(screen.getByRole('region', { name: 'Le cockpit en terminal' })).toBeInTheDocument()
    expect(fetchFn).toHaveBeenCalledOnce()
  })

  it('renders the access journey on /acces, connected through the browser client', () => {
    window.history.pushState({}, '', '/acces')
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: 'Jour 1 → Dernier jour' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Connexion au QG…')
    expect(connectBrowserClient).toHaveBeenCalledOnce()
  })

  it('keeps the deploy log of /log for the HQ admin, then follows the browser history and keeps its scroll', () => {
    const fetchFn = vi.fn<typeof fetch>(() => new Promise(() => undefined))
    vi.stubGlobal('fetch', fetchFn)
    window.history.pushState({}, '', '/log')
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: "Journal réservé à l'administration du QG" })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Se connecter au QG' })).toHaveAttribute('href', '/acces')
    expect(fetchFn).not.toHaveBeenCalled()

    window.history.pushState({}, '', '/hq')
    act(() => window.dispatchEvent(new PopStateEvent('popstate')))
    expect(screen.getByRole('heading', { level: 1, name: /Star Command/ })).toBeInTheDocument()
    expect(document.title).toBe('Star Command — QG')
    expect(window.scrollTo).not.toHaveBeenCalled()
  })

  it('answers an unknown address with the not-found screen, which leads back to the cockpit', async () => {
    const user = userEvent.setup()
    window.history.pushState({}, '', '/oasis')
    render(<App />)

    expect(screen.getByRole('heading', { level: 1, name: 'Écran introuvable' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Retour au cockpit' }))

    expect(window.location.pathname).toBe('/')
    expect(document.title).toBe('Cockpit — NamibPulse')
  })

  it('renders the Decathlon smart description page on /decathlon', () => {
    window.history.pushState({}, '', '/decathlon')
    render(<App />)

    expect(screen.getByTestId('decathlon-view')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: /Chaussettes de sport hautes RS 100/i })).toBeInTheDocument()
  })

  it('does not stack a history entry for the address already shown', async () => {
    const user = userEvent.setup()
    render(<App />)
    window.history.replaceState({}, '', '/voyage')
    const entries = window.history.length

    await user.click(axisLink('/voyage'))
    expect(window.history.length).toBe(entries)
  })
})
