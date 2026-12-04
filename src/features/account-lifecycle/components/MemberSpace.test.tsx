import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Account, Notification, OnboardingStepId, RetentionPolicy } from '../types.ts'
import { earliestClosureDate } from '../schedule.ts'
import { isoDateToEpoch } from '../format.ts'
import { NOW, makeAccount, makeRequest } from '../../../test/lifecycle-fixtures.ts'
import { MemberSpace } from './MemberSpace.tsx'

const INBOX: readonly Notification[] = [
  {
    id: 'notif-1',
    at: NOW,
    kind: 'request_received',
    accountId: 'account-1',
    to: ['account-1'],
    subject: 'Demande bien reçue',
    lines: ['Nous examinons votre dossier.'],
  },
]

function setup(account: Account) {
  const callbacks = {
    onCompleteStep: vi.fn<(stepId: OnboardingStepId) => void>(),
    onScheduleClosure: vi.fn<(closeAt: number, retention: RetentionPolicy) => void>(),
    onCancelClosure: vi.fn<() => void>(),
  }
  render(<MemberSpace account={account} now={NOW} inbox={INBOX} {...callbacks} />)
  return callbacks
}

function entry(to: Account['status'], note: string | null = null) {
  return { id: `entry-${to}`, at: NOW, actorId: 'staff-admin', from: null, to, note }
}

const closure = { closeAt: NOW + 5 * 86_400_000, retention: 'standard', reminderSentAt: null } as const

const MARK_DONE = /^Marquer « .+ » comme fait$/
const CARD = { name: /^Carte d'expédition de Léa Martin, identifiant lea\.martin,/ }

describe('MemberSpace', () => {
  it('greets the member with the first name, role and status', () => {
    setup(makeAccount())
    expect(screen.getByRole('heading', { level: 2, name: 'Bonjour Léa' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Bonjour Léa' })).toHaveTextContent('Explorateur ou exploratrice')
    expect(screen.getByRole('region', { name: 'Bonjour Léa' })).toHaveTextContent('En attente de prise en charge')
  })

  it('shows tracker and inbox but no onboarding for a submitted request', () => {
    setup(makeAccount())
    expect(screen.getByRole('region', { name: 'Suivi de ma demande' })).toBeInTheDocument()
    expect(screen.getByText('Demande bien reçue')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: MARK_DONE })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Programmer/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('img', CARD)).not.toBeInTheDocument()
  })

  it('shows the pause reason', () => {
    setup(makeAccount({ status: 'paused', history: [entry('paused', 'Pièce justificative manquante')] }))
    expect(screen.getByText('Motif : Pièce justificative manquante')).toBeInTheDocument()
  })

  it('shows recap, onboarding and closure form for an active account and forwards callbacks', async () => {
    const callbacks = setup(makeAccount({ status: 'active', login: 'lea.martin', history: [entry('active')] }))
    expect(screen.getByRole('heading', { name: 'Votre compte est actif' })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Prise en main' })).getAllByRole('button', { name: MARK_DONE })).not.toHaveLength(0)
    expect(screen.getByRole('button', { name: /Programmer/ })).toBeInTheDocument()
    expect(screen.getByRole('img', CARD)).toBeInTheDocument()
    const user = userEvent.setup()
    const buttons = screen.getAllByRole('button', { name: MARK_DONE })
    expect(buttons[0]).toBeDefined()
    await user.click(buttons[0] as HTMLElement)
    expect(callbacks.onCompleteStep).toHaveBeenCalledWith('profile')
  })

  it('shows the countdown and cancels a scheduled closure', async () => {
    const callbacks = setup(makeAccount({ status: 'closure_scheduled', login: 'lea.martin', closure, history: [entry('closure_scheduled')] }))
    expect(screen.getByRole('heading', { name: 'Fermeture programmée' })).toBeInTheDocument()
    expect(screen.getByText(/5 j 0 h/)).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Prise en main' })).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: /Annuler/ }))
    expect(callbacks.onCancelClosure).toHaveBeenCalledTimes(1)
  })

  it('shows closure and purge dates without onboarding for a closed account', () => {
    setup(makeAccount({ status: 'closed', closedAt: NOW, purgeAt: NOW + 30 * 86_400_000, history: [entry('closed')] }))
    expect(screen.getByText('Données supprimées le')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Prise en main' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: MARK_DONE })).not.toBeInTheDocument()
    expect(screen.getByText('Demande bien reçue')).toBeInTheDocument()
  })

  it('falls back to a plain greeting without a name', () => {
    setup(makeAccount({ request: makeRequest({ fullName: '' }) }))
    expect(screen.getByRole('heading', { level: 2, name: 'Bonjour' })).toBeInTheDocument()
  })

  it('exposes the inbox as a notifications landmark', () => {
    setup(makeAccount())
    expect(within(screen.getByRole('complementary', { name: 'Notifications' })).getByText('Demande bien reçue')).toBeInTheDocument()
  })

  it('schedules a closure from the form', async () => {
    const callbacks = setup(makeAccount({ status: 'active', login: 'lea.martin', history: [entry('active')] }))
    const earliest = earliestClosureDate(NOW)
    fireEvent.change(screen.getByLabelText('Date de fermeture'), { target: { value: earliest } })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Programmer la fermeture' }))
    expect(callbacks.onScheduleClosure).toHaveBeenCalledWith(isoDateToEpoch(earliest), 'standard')
  })

  it.each([
    ['in_review', "En cours d'examen"],
    ['rejected', 'Refusée'],
  ] as const)('renders the %s status without onboarding nor closure form', (status, label) => {
    setup(makeAccount({ status, history: [entry(status, status === 'rejected' ? 'Dossier incomplet' : null)] }))
    expect(screen.getByRole('region', { name: 'Bonjour Léa' })).toHaveTextContent(label)
    expect(screen.queryByRole('region', { name: 'Prise en main' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Programmer la fermeture' })).not.toBeInTheDocument()
  })
})
