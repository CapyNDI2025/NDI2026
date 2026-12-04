import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ADMIN, LEAD, NOW, makeAccount, makeRequest } from '../../../test/lifecycle-fixtures.ts'
import { confirmWithReason } from '../../../test/lifecycle-actions.ts'
import type { Account, LifecycleEvent, Notification, StaffMember } from '../types.ts'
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
  onAction: vi.fn<(accountId: string, event: LifecycleEvent) => Promise<boolean>>(() => Promise.resolve(true)),
  onAdvanceClock: vi.fn<(ms: number) => void>(),
  onResetClock: vi.fn<() => void>(),
  onResetDemo: vi.fn<() => Promise<boolean>>(() => Promise.resolve(true)),
}

function space(staffMember: StaffMember, list: readonly Account[]) {
  return <HqSpace staffMember={staffMember} accounts={list} now={NOW} inbox={[]} {...handlers} />
}

function setup(staffMember: StaffMember = ADMIN, list: readonly Account[] = accounts) {
  vi.clearAllMocks()
  const view = render(space(staffMember, list))
  return { ...handlers, rerender: (next: readonly Account[]) => view.rerender(space(staffMember, next)) }
}

async function scheduleIrisClosure(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /Iris Blanc/ }))
  await user.type(screen.getByLabelText('Date de fermeture'), '2026-12-20')
  await user.click(screen.getByRole('button', { name: 'Programmer la fermeture' }))
}

describe('HqSpace', () => {
  it('selects the first account to process and shows its sheet', () => {
    setup()

    expect(screen.getByRole('heading', { level: 2, name: 'Espace QG' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Léa Martin' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Léa Martin/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('lea.martin@expedition.example', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText('Explorateur ou exploratrice', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText(/du 10 décembre 2026 au 10 avril 2027/)).toBeInTheDocument()
    expect(screen.getByText('Téléphone satellite, Balise GPS de détresse')).toBeInTheDocument()
    expect(screen.getByText(/Seule dans le Namib/)).toBeInTheDocument()
  })

  it('ages the queue badges on the demo clock, not on the mount time', () => {
    setup(ADMIN, [makeAccount({ id: 'account-1', createdAt: NOW - 5 * 3_600_000 })])

    expect(screen.getByText('en attente depuis 5 h 0 min')).toHaveAttribute('data-level', 'warn')
  })

  it('changes the sheet when another request is selected', async () => {
    const user = userEvent.setup()
    setup()

    await user.click(screen.getByRole('button', { name: /Noé Petit/ }))

    expect(screen.getByRole('heading', { level: 2, name: 'Noé Petit' })).toBeInTheDocument()
    expect(screen.getByText('noe.petit@expedition.example', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText('Aucun')).toBeInTheDocument()
  })

  it('shows an unreadable mission date as typed', () => {
    setup(ADMIN, [makeAccount({ request: makeRequest({ missionStart: 'bientôt' }) })])

    expect(screen.getByText(/du bientôt au 10 avril 2027/)).toBeInTheDocument()
  })

  it('reports the start_review action for the selected account', async () => {
    const user = userEvent.setup()
    const { onAction } = setup()

    await user.click(screen.getByRole('button', { name: 'Prendre en charge' }))

    expect(onAction).toHaveBeenCalledExactlyOnceWith('account-1', { type: 'start_review' })
  })

  it('shows the demo clock to admins and wires it', async () => {
    const user = userEvent.setup()
    const { onAdvanceClock, onResetClock, onResetDemo } = setup(ADMIN)

    await user.click(screen.getByRole('button', { name: '+1 jour' }))
    await user.click(screen.getByRole('button', { name: 'Revenir au présent' }))
    await user.click(screen.getByRole('button', { name: 'Réinitialiser la démo' }))
    await user.click(screen.getByRole('button', { name: 'Confirmer la réinitialisation' }))

    expect(onAdvanceClock).toHaveBeenCalledExactlyOnceWith(24 * 60 * 60 * 1000)
    expect(onResetClock).toHaveBeenCalledOnce()
    expect(onResetDemo).toHaveBeenCalledOnce()
  })

  it('hides the demo clock from mission leads', () => {
    setup(LEAD)

    expect(screen.queryByRole('heading', { name: 'Horloge de démonstration' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Boîte de réception/i })).toBeInTheDocument()
  })

  it('schedules and cancels a closure on an active account', async () => {
    const user = userEvent.setup()
    const { onAction, rerender } = setup()

    await scheduleIrisClosure(user)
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

  it('moves focus to the sheet title on selection but not on first render', async () => {
    const user = userEvent.setup()
    setup()
    expect(screen.getByRole('heading', { level: 2, name: 'Léa Martin' })).not.toHaveFocus()

    await user.click(screen.getByRole('button', { name: /Noé Petit/ }))

    expect(screen.getByRole('heading', { level: 2, name: 'Noé Petit' })).toHaveFocus()
  })

  it('picks up an account that arrives after the first render', () => {
    const { rerender } = setup(ADMIN, [])
    expect(screen.getByText('Sélectionnez une demande dans la file')).toBeInTheDocument()

    rerender(accounts)

    expect(screen.getByRole('heading', { level: 2, name: 'Léa Martin' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Suivi de la demande de Léa Martin' })).toBeInTheDocument()
  })

  it('reports approve, pause with a reason and reject', async () => {
    const user = userEvent.setup()
    const { onAction } = setup(ADMIN, [makeAccount({ id: 'account-3', status: 'in_review' })])

    await user.click(screen.getByRole('button', { name: 'Valider' }))
    await confirmWithReason(user, 'Mettre en pause', 'Motif de la mise en pause', 'Dossier incomplet')
    await confirmWithReason(user, 'Refuser', 'Motif du refus', 'Hors périmètre')

    expect(onAction.mock.calls).toEqual([
      ['account-3', { type: 'approve' }],
      ['account-3', { type: 'pause', reason: 'Dossier incomplet' }],
      ['account-3', { type: 'reject', reason: 'Hors périmètre' }],
    ])
  })

  it('drops the review section once nothing is left to review, focus moving to the sheet title', async () => {
    const user = userEvent.setup()
    const { rerender } = setup(ADMIN, [makeAccount({ id: 'account-3', status: 'in_review' })])
    await user.click(screen.getByRole('button', { name: /Léa Martin/ }))
    expect(screen.getByRole('heading', { level: 3, name: 'Actions de revue' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Valider' }))
    rerender([makeAccount({ id: 'account-3', status: 'active' })])

    expect(screen.queryByRole('heading', { name: 'Actions de revue' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Léa Martin' })).toHaveFocus()
  })

  it.each([
    ['paused', 'En pause'],
    ['rejected', 'Refusée'],
    ['closed', 'Compte fermé'],
  ] as const)('shows the sheet of a %s account', async (status, label) => {
    const user = userEvent.setup()
    setup(ADMIN, [makeAccount({ id: 'account-4', status, closedAt: NOW, purgeAt: NOW })])

    await user.click(screen.getByRole('button', { name: /Léa Martin/ }))

    expect(screen.getByRole('heading', { level: 2, name: 'Léa Martin' })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Fiche de la demande' })).getAllByText(label).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: 'Prendre en charge' })).not.toBeInTheDocument()
  })

  it('gives a lead neither the clock nor admin review actions, but closure management', async () => {
    const user = userEvent.setup()
    const { onAction } = setup(LEAD, [IRIS, makeAccount()])

    expect(screen.queryByRole('button', { name: '+1 jour' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Prendre en charge' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Refuser' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Actions de revue' })).not.toBeInTheDocument()

    await scheduleIrisClosure(user)
    expect(onAction).toHaveBeenCalledOnce()
  })

  it('falls back to no selection when the selected account disappears', () => {
    const { rerender } = setup()
    expect(screen.getByRole('heading', { level: 2, name: 'Léa Martin' })).toBeInTheDocument()

    rerender([IRIS])

    expect(screen.getByText('Sélectionnez une demande dans la file')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent("La demande n'est plus disponible")
    expect(within(screen.getByRole('region', { name: /Comptes actifs/ })).getByText('Iris Blanc')).toBeInTheDocument()
  })

  it('starts with no selection when nothing is waiting for review', () => {
    setup(ADMIN, [IRIS])

    expect(screen.getByText('Sélectionnez une demande dans la file')).toBeInTheDocument()
  })

  it('opens on the key figures, above the queue, with the reminders of the HQ inbox', () => {
    const reminder: Notification = {
      id: 'reminder',
      at: NOW,
      kind: 'closure_reminder',
      accountId: IRIS.id,
      to: [IRIS.id, ADMIN.id],
      subject: 'Rappel',
      lines: [],
    }
    render(<HqSpace staffMember={ADMIN} accounts={accounts} now={NOW} inbox={[reminder]} {...handlers} />)

    const board = screen.getByRole('region', { name: 'Tableau de bord' })
    const read = (label: string) => within(board).getByText(label).nextElementSibling?.lastElementChild?.textContent
    expect([read('Demandes à traiter'), read('Comptes actifs'), read('Rappels envoyés')]).toEqual(['2', '1', '1'])
    const queue = screen.getByRole('region', { name: 'File des demandes' })
    expect(board.compareDocumentPosition(queue)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
})
