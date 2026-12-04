import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ADMIN, makeState, NOW } from '../../../test/lifecycle-fixtures.ts'
import type { LifecycleClient } from '../client.ts'
import { SOUND_KEY } from '../feedback/useFeedbackCues.ts'
import { readSession } from '../session.ts'
import styles from './AccessPage.module.css'
import { AccessPage } from './AccessPage.tsx'

/** Seuls le chargement et l'abonnement servent ici : aucune action n'est envoyée. */
function stubClient(subscribe: LifecycleClient['subscribe'] = () => () => undefined): LifecycleClient {
  const client: Pick<LifecycleClient, 'load' | 'subscribe'> = {
    load: vi.fn<LifecycleClient['load']>(() => Promise.resolve({ state: makeState(), now: NOW })),
    subscribe,
  }
  return client as LifecycleClient
}

const crash: LifecycleClient['subscribe'] = () => {
  throw new Error('Flux temps réel indisponible')
}

function connectTo(client: LifecycleClient) {
  return vi.fn<() => Promise<LifecycleClient>>(() => Promise.resolve(client))
}

/** Rend la page puis attend l'écran d'accueil du parcours, une fois le client connecté. */
async function renderConnected(client = stubClient()) {
  const user = userEvent.setup()
  render(<AccessPage connect={connectTo(client)} />)
  expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
  return user
}

describe('AccessPage', () => {
  beforeAll(() => {
    // jsdom n'implémente pas la modalité du `<dialog>` : on reproduit l'attribut `open`.
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
  })

  afterEach(() => {
    sessionStorage.clear()
    localStorage.clear()
  })

  it('announces the connection, then shows the journey under the page intro', async () => {
    render(<AccessPage connect={connectTo(stubClient())} />)

    expect(screen.getByRole('heading', { level: 1, name: 'Jour 1 → Dernier jour' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Connexion au QG…')
    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
    expect(screen.queryByText('Connexion au QG…')).not.toBeInTheDocument()
  })

  it('themes the whole page, header and footer included, with a single Namib Flow scope', async () => {
    await renderConnected()

    const scope = screen.getByRole('banner').closest('[data-theme]')
    expect(styles.namibTheme).toBeTruthy()
    expect(scope).toHaveClass(String(styles.namibTheme))
    expect(scope).toHaveAttribute('data-theme', 'namib')
    expect(scope).toContainElement(screen.getByRole('contentinfo'))
    expect(document.querySelectorAll('[data-theme]')).toHaveLength(1)
  })

  it('marks the access journey as the current page of the main navigation', () => {
    render(<AccessPage connect={connectTo(stubClient())} />)

    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument()
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Accès expédition')
  })

  it('keeps the header and the intro and raises an alert when the connection fails', async () => {
    render(<AccessPage connect={() => Promise.reject(new Error('QG injoignable'))} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Connexion au QG impossible')
    expect(screen.getByRole('heading', { level: 1, name: 'Jour 1 → Dernier jour' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mode fatigue' })).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('connects only once under StrictMode', async () => {
    const connect = connectTo(stubClient())
    render(
      <StrictMode>
        <AccessPage connect={connect} />
      </StrictMode>,
    )

    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
    expect(connect).toHaveBeenCalledOnce()
  })

  it('ignores a connection that settles after the page is gone', async () => {
    const client = stubClient()
    const settle: Array<(value: LifecycleClient) => void> = []
    const { unmount } = render(<AccessPage connect={() => new Promise((resolve) => settle.push(resolve))} />)

    unmount()
    await act(async () => settle.forEach((resolve) => resolve(client)))

    expect(client.load).not.toHaveBeenCalled()
    expect(screen.queryByRole('main')).not.toBeInTheDocument()
  })

  it('keeps the demo session in the tab storage', async () => {
    const user = await renderConnected()

    await user.click(screen.getByRole('button', { name: /Camille Durand/ }))
    expect(readSession(sessionStorage)).toEqual({ userId: ADMIN.id })
    await user.click(screen.getByRole('button', { name: 'Changer de compte' }))
    expect(readSession(sessionStorage)).toBeNull()
  })

  it('shows the signed-in person in the shared header through the page connection', async () => {
    const connect = connectTo(stubClient())
    const user = userEvent.setup()
    render(<AccessPage connect={connect} />)
    const banner = within(screen.getByRole('banner'))
    expect(banner.getByRole('link', { name: 'Se connecter' })).toBeInTheDocument()

    await user.click(await screen.findByRole('button', { name: /Camille Durand/ }))
    const badge = within(banner.getByRole('region', { name: 'Compte connecté' }))
    expect(badge.getByText('QG : administration')).toBeInTheDocument()
    expect(connect).toHaveBeenCalledOnce()
  })

  it('toggles the comfort mode from the header', async () => {
    const user = await renderConnected()

    const toggle = screen.getByRole('button', { name: 'Mode fatigue' })
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
  })

  it('offers a sound switch, off by default, remembered for the tab', async () => {
    const user = await renderConnected()

    const toggle = screen.getByRole('button', { name: 'Sons' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(sessionStorage.getItem(SOUND_KEY)).toBe('true')
  })

  it('isolates a crashing journey behind its error boundary', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    render(<AccessPage connect={connectTo(stubClient(crash))} />)

    expect(await screen.findByText('Erreur dans Accès expédition')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Jour 1 → Dernier jour' })).toBeInTheDocument()
  })

  it('opens the shortcuts help from the header button or the ? key', async () => {
    const user = await renderConnected()

    await user.click(screen.getByRole('button', { name: 'Raccourcis clavier' }))
    expect(screen.getByRole('dialog', { name: 'Raccourcis clavier' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Fermer' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.keyboard('?')
    expect(screen.getByRole('dialog', { name: 'Raccourcis clavier' })).toBeInTheDocument()
  })
})
