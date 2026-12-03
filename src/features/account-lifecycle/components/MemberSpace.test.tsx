import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Account, Notification, OnboardingStepId, RetentionPolicy } from '../types.ts'
import { NOW, makeAccount } from '../../../test/lifecycle-fixtures.ts'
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
  const callbacks = { onCompleteStep: vi.fn<(stepId: OnboardingStepId) => void>(),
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

describe('MemberSpace', () => {
  it('greets the member with the first name, role and status', () => {
    setup(makeAccount())
    expect(screen.getByRole('heading', { level: 2, name: 'Bonjour Léa' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Bonjour Léa' })).toHaveTextContent('Explorateur ou exploratrice')
    expect(screen.getByRole('region', { name: 'Bonjour Léa' })).toHaveTextContent('Demande envoyée')
  })

  it('shows tracker and inbox but no onboarding for a submitted request', () => {
    setup(makeAccount())
    expect(screen.getByRole('region', { name: 'Suivi de ma demande' })).toBeInTheDocument()
    expect(screen.getByText('Demande bien reçue')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Marquer comme fait' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Programmer/ })).not.toBeInTheDocument()
  })

  it('shows the pause reason', () => {
    setup(makeAccount({ status: 'paused', history: [entry('paused', 'Pièce justificative manquante')] }))
    expect(screen.getByText('Motif : Pièce justificative manquante')).toBeInTheDocument()
  })

  it('shows recap, onboarding and closure form for an active account and forwards callbacks', async () => {
    const callbacks = setup(makeAccount({ status: 'active', login: 'lea.martin', history: [entry('active')] }))
    expect(screen.getByRole('heading', { name: 'Votre compte est actif' })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Prise en main' })).getAllByRole('button', { name: 'Marquer comme fait' })).not.toHaveLength(0)
    expect(screen.getByRole('button', { name: /Programmer/ })).toBeInTheDocument()
    const [firstButton] = screen.getAllByRole('button', { name: 'Marquer comme fait' })
    if (firstButton === undefined) {
      throw new Error('Aucun bouton de prise en main')
    }
    await userEvent.click(firstButton)
    expect(callbacks.onCompleteStep).toHaveBeenCalledWith('profile')
  })

  it('shows the countdown and cancels a scheduled closure', async () => {
    const callbacks = setup(makeAccount({ status: 'closure_scheduled', login: 'lea.martin', closure, history: [entry('closure_scheduled')] }))
    expect(screen.getByRole('heading', { name: 'Fermeture programmée' })).toBeInTheDocument()
    expect(screen.getByText(/5 j 0 h/)).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Prise en main' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Annuler/ }))
    expect(callbacks.onCancelClosure).toHaveBeenCalledTimes(1)
  })

  it('shows closure and purge dates without onboarding for a closed account', () => {
    setup(makeAccount({ status: 'closed', closedAt: NOW, purgeAt: NOW + 30 * 86_400_000, history: [entry('closed')] }))
    expect(screen.getByText('Données supprimées le')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Prise en main' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Marquer comme fait' })).not.toBeInTheDocument()
    expect(screen.getByText('Demande bien reçue')).toBeInTheDocument()
  })
})
