import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ADMIN, NOW } from '../../../test/lifecycle-fixtures.ts'
import { COMFORT_STORAGE_KEY } from '../../comfort/useComfortMode.ts'
import type { LifecycleClient } from '../client.ts'
import { createLocalClient } from '../client-local.ts'
import { seedState } from '../seed.ts'
import { createMemoryStore } from '../store.ts'
import type { LifecycleState } from '../types.ts'
import { HqTeamRoster } from './HqTeamRoster.tsx'

type Navigate = (path: string) => void

/** Vrai client local sur l'état de démonstration, sans tick périodique : chaque action publie un nouvel état. */
function liveClient(state: LifecycleState = seedState(NOW)): LifecycleClient {
  let count = 0
  return createLocalClient({
    store: createMemoryStore(state),
    ids: { next: () => `id-${++count}` },
    realNow: () => NOW,
    schedule: () => () => undefined,
  })
}

const connectTo = (client: LifecycleClient) => vi.fn<() => Promise<LifecycleClient>>(() => Promise.resolve(client))

async function renderRoster(client = liveClient(), onNavigate?: Navigate) {
  render(<HqTeamRoster connect={connectTo(client)} onNavigate={onNavigate} />)
  return within(await screen.findByRole('list', { name: "Membres d'expédition" }))
}

/** Clique sur le lien et renvoie si la navigation du navigateur a été empêchée (puis l'empêche dans tous les cas). */
function clickPrevented(link: HTMLElement, init: MouseEventInit = {}): boolean {
  let prevented = false
  const observe = (event: Event) => {
    prevented = event.defaultPrevented
    event.preventDefault()
  }
  document.addEventListener('click', observe)
  fireEvent.click(link, init)
  document.removeEventListener('click', observe)
  return prevented
}

describe('HqTeamRoster', () => {
  afterEach(() => localStorage.clear())

  it("annonce la connexion, puis liste les vrais comptes avec leur rôle et leur statut", async () => {
    render(<HqTeamRoster connect={connectTo(liveClient())} />)
    expect(screen.getByRole('heading', { level: 2, name: "L'équipe de l'expédition" })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Connexion au QG…')

    const members = within(await screen.findByRole('list', { name: "Membres d'expédition" }))
    const rows = members.getAllByRole('listitem')
    expect(rows.map((row) => row.querySelector('[data-status]')?.textContent)).toEqual([
      'Compte actif',
      'En pause',
      'En attente de prise en charge',
    ])
    expect(rows[0]).toHaveTextContent(/Léa Martin.*Explorateur ou exploratrice/)
    expect(rows[1]).toHaveTextContent(/Inès Roux.*Médecin/)
    expect(rows[2]).toHaveTextContent(/Noé Petit.*Scientifique/)

    const staff = within(screen.getByRole('list', { name: 'Équipe du QG' })).getAllByRole('listitem')
    expect(staff.map((row) => row.textContent)).toEqual(['Camille DurandQG : administration', 'Sacha MorelChef ou cheffe de mission'])
  })

  it('met Léa en avant avec le jour de mission et le pouls venus de la montre NamibPulse X1', async () => {
    const lea = within((await renderRoster()).getAllByRole('listitem')[0] as HTMLElement)
    expect(lea.getByText('En mission — jour 47')).toBeInTheDocument()
    expect(lea.getByText(/Signe de vie : 74 BPM/)).toBeInTheDocument()
    expect(lea.getByRole('link', { name: 'Voir sa montre NamibPulse X1' })).toHaveAttribute('href', '/montre')
  })

  it("ne met personne en avant quand le compte de Léa n'est pas dans l'expédition", async () => {
    const state = seedState(NOW)
    await renderRoster(liveClient({ ...state, accounts: state.accounts.filter((account) => account.id !== 'demo-member') }))
    expect(screen.queryByText(/En mission/)).not.toBeInTheDocument()
  })

  it("compte les demandes à traiter et suit en direct les décisions du QG", async () => {
    const client = liveClient()
    const members = await renderRoster(client)
    const noe = () => members.getByText('Noé Petit').closest('li') as HTMLElement
    expect(screen.getByRole('status')).toHaveTextContent('1 demande en attente')
    expect(screen.getByRole('link', { name: "Traiter dans l'espace QG" })).toHaveAttribute('href', '/acces')

    await act(() => client.dispatch(ADMIN.id, 'demo-pending', { type: 'start_review' }))
    expect(within(noe()).getByText("En cours d'examen")).toHaveAttribute('data-status', 'in_review')
    expect(screen.getByRole('status')).toHaveTextContent('1 demande en attente')

    await act(() => client.dispatch(ADMIN.id, 'demo-pending', { type: 'pause', reason: 'Visa en attente' }))
    expect(within(noe()).getByText('En pause')).toHaveAttribute('data-status', 'paused')
    expect(screen.getByRole('status')).toHaveTextContent('0 demande en attente')
  })

  it("confie un clic simple sur un lien à onNavigate, sans recharger la page", async () => {
    const onNavigate = vi.fn<Navigate>()
    await renderRoster(liveClient(), onNavigate)
    expect(clickPrevented(screen.getByRole('link', { name: "Traiter dans l'espace QG" }))).toBe(true)
    expect(clickPrevented(screen.getByRole('link', { name: 'Voir sa montre NamibPulse X1' }))).toBe(true)
    expect(onNavigate.mock.calls).toEqual([['/acces'], ['/montre']])
  })

  it.each<[string, MouseEventInit]>([
    ['Ctrl', { ctrlKey: true }],
    ['Cmd', { metaKey: true }],
    ['Maj', { shiftKey: true }],
    ['Alt', { altKey: true }],
    ['le bouton du milieu', { button: 1 }],
  ])('laisse le navigateur ouvrir le lien avec %s', async (_, init) => {
    const onNavigate = vi.fn<Navigate>()
    await renderRoster(liveClient(), onNavigate)
    expect(clickPrevented(screen.getByRole('link', { name: "Traiter dans l'espace QG" }), init)).toBe(false)
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('garde des liens ordinaires sans onNavigate', async () => {
    await renderRoster()
    expect(clickPrevented(screen.getByRole('link', { name: "Traiter dans l'espace QG" }))).toBe(false)
  })

  it.each<[string, LifecycleClient['load'], RegExp]>([
    ['chargement en cours', () => new Promise(() => undefined), /Chargement de l’équipe…/],
    ['chargement refusé', () => Promise.reject(new Error('panne')), /Une erreur inattendue est survenue/],
  ])("garde l'état du %s dans la carte", async (_, load, text) => {
    render(<HqTeamRoster connect={connectTo({ ...liveClient(), load })} />)
    expect(await screen.findByText(text)).toBeInTheDocument()
  })

  it('signale une connexion impossible sans casser la page', async () => {
    render(<HqTeamRoster connect={() => Promise.reject(new Error('hors ligne'))} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Connexion au QG impossible : rechargez la page.')
  })

  it('ne se connecte qu’une fois, même au double montage de StrictMode', async () => {
    const connect = connectTo(liveClient())
    render(
      <StrictMode>
        <HqTeamRoster connect={connect} />
      </StrictMode>,
    )
    await screen.findByRole('list', { name: "Membres d'expédition" })
    expect(connect).toHaveBeenCalledTimes(1)
  })

  it("coupe l'apparition douce en mode fatigue", async () => {
    localStorage.setItem(COMFORT_STORAGE_KEY, 'true')
    await renderRoster()
    expect(screen.getByRole('region', { name: "L'équipe de l'expédition" })).toHaveAttribute('data-calm', 'true')
  })
})
