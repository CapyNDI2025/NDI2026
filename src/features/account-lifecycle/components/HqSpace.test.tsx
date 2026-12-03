import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ADMIN, LEAD, NOW, makeAccount, makeRequest } from '../../../test/lifecycle-fixtures.ts'
import type { Account, LifecycleEvent, StaffMember } from '../types.ts'
import { HqSpace } from './HqSpace.tsx'

const IRIS = makeAccount({ id: 'account-9', status: 'active', login: 'iris.blanc', request: makeRequest({ fullName: 'Iris Blanc' }) })

const accounts: readonly Account[] = [
  IRIS,
  makeAccount({ id: 'account-1' }),
  makeAccount({
    id: 'account-2',
    status: 'in_review',
    request: makeRequest({ fullName: 'Noé Petit', email: 'noe.petit@expedition.example', expeditionRole: 'medic', equipment: [] }),
  }),
]

const handlers = {
  onAction: vi.fn<(accountId: string, event: LifecycleEvent) => void>(),
  onAdvanceClock: vi.fn<(ms: number) => void>(),
  onResetClock: vi.fn<() => void>(),
}

function space(staffMember: StaffMember, list: readonly Account[]) {
  return <HqSpace staffMember={staffMember} accounts={list} now={NOW} inbox={[]} {...handlers} />
}

function setup(staffMember: StaffMember = ADMIN, list: readonly Account[] = accounts) {
  vi.clearAllMocks()
  const view = render(space(staffMember, list))
  return { ...handlers, rerender: (next: readonly Account[]) => view.rerender(space(staffMember, next)) }
}

describe('HqSpace', () => {
  it('selects the first account to process and shows its sheet', () => {
    setup()

    expect(screen.getByRole('heading', { level: 2, name: 'Espace QG' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Léa Martin' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Léa Martin/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('lea.martin@expedition.example')).toBeInTheDocument()
    expect(screen.getByText('Explorateur ou exploratrice', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText(/du 10 décembre 2026 au 10 avril 2027/)).toBeInTheDocument()
    expect(screen.getByText('Téléphone satellite, Balise GPS de détresse')).toBeInTheDocument()
    expect(screen.getByText(/Seule dans le Namib/)).toBeInTheDocument()
  })

  it('changes the sheet when another request is selected', async () => {
    const user = userEvent.setup()
    setup()

    await user.click(screen.getByRole('button', { name: /Noé Petit/ }))

    expect(screen.getByRole('heading', { level: 3, name: 'Noé Petit' })).toBeInTheDocument()
    expect(screen.getByText('noe.petit@expedition.example')).toBeInTheDocument()
    expect(screen.getByText('Aucun')).toBeInTheDocument()
  })

  it('reports the start_review action for the selected account', async () => {
    const user = userEvent.setup()
    const { onAction } = setup()

    await user.click(screen.getByRole('button', { name: 'Prendre en charge' }))

    expect(onAction).toHaveBeenCalledExactlyOnceWith('account-1', { type: 'start_review' })
  })

  it('shows the demo clock to admins and wires it', async () => {
    const user = userEvent.setup()
    const { onAdvanceClock, onResetClock } = setup(ADMIN)

    await user.click(screen.getByRole('button', { name: '+1 jour' }))
    await user.click(screen.getByRole('button', { name: 'Revenir au présent' }))

    expect(onAdvanceClock).toHaveBeenCalledExactlyOnceWith(24 * 60 * 60 * 1000)
    expect(onResetClock).toHaveBeenCalledOnce()
  })

  it('hides the demo clock from mission leads', () => {
    setup(LEAD)

    expect(screen.queryByRole('heading', { name: 'Horloge de démonstration' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Boîte de réception/i })).toBeInTheDocument()
  })

  it('schedules and cancels a closure on an active account', async () => {
    const user = userEvent.setup()
    const { onAction, rerender } = setup()

    await user.click(screen.getByRole('button', { name: /Iris Blanc/ }))
    fireEvent.change(screen.getByLabelText('Date de fermeture'), { target: { value: '2026-12-20' } })
    await user.click(screen.getByRole('button', { name: 'Programmer la fermeture' }))
    expect(onAction).toHaveBeenCalledExactlyOnceWith('account-9', {
      type: 'schedule_closure',
      closeAt: Date.UTC(2026, 11, 20),
      retention: 'standard',
    })

    const scheduled = makeAccount({
      id: 'account-9',
      status: 'closure_scheduled',
      closure: { closeAt: Date.UTC(2026, 11, 20), retention: 'standard', reminderSentAt: null },
    })
    rerender([scheduled])
    await user.click(screen.getByRole('button', { name: 'Annuler la fermeture' }))
    expect(onAction).toHaveBeenLastCalledWith('account-9', { type: 'cancel_closure' })
  })

  it('invites to select a request when the list is empty', () => {
    setup(ADMIN, [])

    expect(screen.getByText('Sélectionnez une demande dans la file')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Prendre en charge' })).not.toBeInTheDocument()
  })

  it('falls back to no selection when the selected account disappears', () => {
    const { rerender } = setup()
    expect(screen.getByRole('heading', { level: 3, name: 'Léa Martin' })).toBeInTheDocument()

    rerender([IRIS])

    expect(screen.getByText('Sélectionnez une demande dans la file')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: /Comptes actifs/ })).getByText('Iris Blanc')).toBeInTheDocument()
  })

  it('starts with no selection when nothing is waiting for review', () => {
    setup(ADMIN, [IRIS])

    expect(screen.getByText('Sélectionnez une demande dans la file')).toBeInTheDocument()
  })
})
