import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { NOW, makeAccount, makeRequest } from '../../../test/lifecycle-fixtures.ts'
import { AdminQueue } from './AdminQueue.tsx'

const accounts = [
  makeAccount({ id: 'a1', status: 'submitted', updatedAt: NOW - 1000 }),
  makeAccount({ id: 'a2', status: 'in_review', updatedAt: NOW, request: makeRequest({ fullName: 'Noé Petit', expeditionRole: 'medic' }) }),
  makeAccount({ id: 'a3', status: 'paused', request: makeRequest({ fullName: 'Iris Blanc' }) }),
  makeAccount({ id: 'a4', status: 'closure_scheduled', request: makeRequest({ fullName: 'Paul Roux' }) }),
]

describe('AdminQueue', () => {
  it('renders the four sections with their counts and empty placeholders', () => {
    render(<AdminQueue accounts={accounts} selectedId={null} onSelect={() => undefined} />)

    const todo = screen.getByRole('region', { name: /À traiter/ })
    expect(within(todo).getByText('2')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: /En pause/ })).getByText('1')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: /Comptes actifs/ })).getByText('1')).toBeInTheDocument()
    const archived = screen.getByRole('region', { name: /Archivés/ })
    expect(within(archived).getByText('Rien ici')).toBeInTheDocument()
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
    await user.keyboard('{Enter}')

    expect(onSelect).toHaveBeenCalledWith('a2')
  })
})
