import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HOUR_MS, MINUTE_MS } from '../config.ts'
import { NOW, makeAccount, makeRequest } from '../../../test/lifecycle-fixtures.ts'
import { AdminQueue } from './AdminQueue.tsx'

const accounts = [
  makeAccount({ id: 'a1', status: 'submitted', updatedAt: NOW - 1000 }),
  makeAccount({ id: 'a2', status: 'in_review', updatedAt: NOW, request: makeRequest({ fullName: 'Noé Petit', expeditionRole: 'medic' }) }),
  makeAccount({ id: 'a3', status: 'paused', request: makeRequest({ fullName: 'Iris Blanc' }) }),
  makeAccount({ id: 'a4', status: 'closure_scheduled', request: makeRequest({ fullName: 'Paul Roux' }) }),
]

const todoNames = () =>
  within(screen.getByRole('region', { name: /À traiter/ }))
    .getAllByRole('button')
    .map((button) => button.textContent?.slice(0, 4))

describe('AdminQueue', () => {
  it('renders the four sections with their counts and empty placeholders', () => {
    render(<AdminQueue accounts={accounts} selectedId={null} onSelect={() => undefined} />)

    const todo = screen.getByRole('region', { name: /À traiter/ })
    expect(within(todo).getByText('2')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: /En pause/ })).getByText('1')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: /Comptes actifs/ })).getByText('1')).toBeInTheDocument()
    const archived = screen.getByRole('region', { name: /Archivés/ })
    expect(within(archived).getByText('Aucun compte refusé ou fermé.')).toBeInTheDocument()
  })

  it('shows name, expedition role and status badge, most recent first', () => {
    render(<AdminQueue accounts={accounts} selectedId={null} onSelect={() => undefined} />)

    const todo = screen.getByRole('region', { name: /À traiter/ })
    const buttons = within(todo).getAllByRole('button')
    expect(buttons[0]).toHaveTextContent('Noé Petit')
    expect(buttons[0]).toHaveTextContent('Médecin')
    expect(buttons[0]).toHaveTextContent("En cours d'examen")
    expect(buttons[1]).toHaveTextContent('Léa Martin')
  })

  it('tells namesakes apart by login, or by request e-mail before activation', () => {
    const namesakes = [makeAccount({ id: 'lea-1', status: 'active', login: 'lea.martin2' }), makeAccount({ id: 'lea-2' })]
    render(<AdminQueue accounts={namesakes} selectedId={null} onSelect={() => undefined} />)

    expect(screen.getByRole('button', { name: /Léa Martin.*lea\.martin2/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Léa Martin.*lea\.martin@expedition\.example/ })).toBeInTheDocument()
  })

  it('marks the selected account with aria-pressed', () => {
    render(<AdminQueue accounts={accounts} selectedId="a3" onSelect={() => undefined} />)

    expect(screen.getByRole('button', { name: /Iris Blanc/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /Paul Roux/ })).toHaveAttribute('aria-pressed', 'false')
  })

  it('selects an account with the keyboard', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn<(id: string) => void>()
    render(<AdminQueue accounts={accounts} selectedId={null} onSelect={onSelect} />)

    await user.tab()
    await user.tab()
    await user.tab()
    await user.keyboard('{Enter}')

    expect(onSelect).toHaveBeenCalledWith('a2')
  })

  describe('search, sort and SLA age', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    const fresh = makeAccount({ id: 'p1', createdAt: NOW - 2 * HOUR_MS - 14 * MINUTE_MS, request: makeRequest({ fullName: 'Éloïse Brun' }) })
    const pending = [
      fresh,
      makeAccount({ id: 'p2', createdAt: NOW - 10 * HOUR_MS, status: 'in_review', request: makeRequest({ fullName: 'Anna Vial' }) }),
      makeAccount({ id: 'p3', createdAt: NOW - 30 * HOUR_MS, request: makeRequest({ fullName: 'Zoé Cler' }) }),
    ]
    const renderPending = () =>
      render(<AdminQueue accounts={pending} selectedId={null} onSelect={() => undefined} now={NOW} />)

    it('shows an SLA badge with a text age and a level on pending requests only', () => {
      render(<AdminQueue accounts={[...pending, makeAccount({ id: 'p4', status: 'paused' })]} selectedId={null} onSelect={() => undefined} now={NOW} />)

      expect(screen.getByText('en attente depuis 2 h 14 min')).toHaveAttribute('data-level', 'ok')
      expect(screen.getByText('en attente depuis 10 h 0 min')).toHaveAttribute('data-level', 'warn')
      expect(screen.getByText('en attente depuis 1 j 6 h')).toHaveAttribute('data-level', 'late')
      expect(screen.getAllByText(/en attente depuis/)).toHaveLength(3)
    })

    it('uses the real clock when no reference instant is given', () => {
      vi.useFakeTimers({ now: NOW + 5 * HOUR_MS, toFake: ['Date'] })
      render(<AdminQueue accounts={[fresh]} selectedId={null} onSelect={() => undefined} />)

      expect(screen.getByText('en attente depuis 7 h 14 min')).toBeInTheDocument()
    })

    it('exposes the search field to the keyboard shortcut', () => {
      renderPending()

      expect(screen.getByLabelText(/Rechercher une demande/)).toHaveAttribute('data-shortcut', 'search')
    })

    it('sorts oldest first by default, then newest first or by name', async () => {
      const user = userEvent.setup()
      renderPending()
      expect(todoNames()).toEqual(['Zoé ', 'Anna', 'Éloï'])

      await user.selectOptions(screen.getByLabelText('Trier par'), 'newest')
      expect(todoNames()).toEqual(['Éloï', 'Anna', 'Zoé '])

      await user.selectOptions(screen.getByLabelText('Trier par'), 'name')
      expect(todoNames()).toEqual(['Anna', 'Éloï', 'Zoé '])
    })

    it('filters instantly, ignoring case and accents, and announces the count politely', async () => {
      const user = userEvent.setup()
      renderPending()
      const live = screen.getByText('3 demandes affichées')
      expect(live).toHaveAttribute('aria-live', 'polite')

      await user.type(screen.getByLabelText(/Rechercher une demande/), 'ELOISE')

      expect(live).toHaveTextContent('1 demande affichée')
      expect(todoNames()).toEqual(['Éloï'])
      const todo = screen.getByRole('region', { name: /À traiter/ })
      expect(within(todo).getByText('1')).toBeInTheDocument()
    })

    it('says so clearly when nothing matches, then recovers', async () => {
      const user = userEvent.setup()
      renderPending()
      const search = screen.getByLabelText(/Rechercher une demande/)

      await user.type(search, 'introuvable')
      expect(screen.getByText('Aucune demande affichée')).toBeInTheDocument()
      expect(screen.getByText('Aucune demande ne correspond à votre recherche.')).toBeInTheDocument()
      for (const empty of ['Aucune demande en attente de validation.', 'Aucune demande en pause.', 'Aucun compte actif sur le terrain.', 'Aucun compte refusé ou fermé.']) {
        expect(screen.getByText(empty)).toBeInTheDocument()
      }

      await user.clear(search)
      expect(screen.queryByText(/ne correspond/)).not.toBeInTheDocument()
      expect(screen.getByText('3 demandes affichées')).toBeInTheDocument()
    })

    it('keeps filtered-out rows mounted for the exit animation but hidden and inert', async () => {
      const user = userEvent.setup()
      const { container } = renderPending()

      await user.type(screen.getByLabelText(/Rechercher une demande/), 'anna')

      const rows = container.querySelectorAll('li')
      expect(rows).toHaveLength(3)
      expect([...rows].filter((row) => row.hasAttribute('inert'))).toHaveLength(2)
      expect([...rows].filter((row) => row.getAttribute('aria-hidden') === 'true')).toHaveLength(2)
    })
  })
})
