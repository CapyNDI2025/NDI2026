import { createRef } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LEAD, NOW, makeAccount, makeRequest } from '../../../test/lifecycle-fixtures.ts'
import { pasteInto } from '../../../test/lifecycle-actions.ts'
import { DAY_MS, HOUR_MS } from '../config.ts'
import { isoDateToEpoch } from '../format.ts'
import type { Account, LifecycleEvent, Notification } from '../types.ts'
import { LeadSpace } from './LeadSpace.tsx'

const ALL_STEPS = ['profile', 'equipment-check', 'emergency-contact', 'cockpit-tour'] as const

function person(id: string, fullName: string, overrides: Partial<Account>): Account {
  return makeAccount({ id, request: makeRequest({ fullName }), ...overrides })
}

const activatedDaysAgo = (days: number) => [
  { id: 'entry-on', at: NOW - days * DAY_MS, actorId: LEAD.id, from: 'in_review', to: 'active', note: null },
] as const

const IRIS = person('iris', 'Iris Blanc', { status: 'active', onboardingDone: ['profile'], history: activatedDaysAgo(4) })
const MAX = person('max', 'Max Roy', {
  status: 'closure_scheduled',
  onboardingDone: ALL_STEPS.slice(0, 3),
  closure: { closeAt: NOW + 10 * DAY_MS, retention: 'standard', reminderSentAt: null },
})
const LEO = person('leo', 'Léo Garnier', {
  status: 'closure_scheduled',
  onboardingDone: ALL_STEPS,
  closure: { closeAt: NOW + DAY_MS, retention: 'extended', reminderSentAt: NOW },
})
const ACCOUNTS: readonly Account[] = [
  MAX,
  person('noe', 'Noé Petit', { status: 'submitted', createdAt: NOW - 2 * HOUR_MS }),
  IRIS,
  person('ines', 'Inès Roux', { status: 'in_review', createdAt: NOW - 3 * DAY_MS }),
  person('ana', 'Ana Vidal', { status: 'paused' }),
  LEO,
]

const INBOX: readonly Notification[] = [
  { id: 'n-1', at: NOW, kind: 'closure_reminder', accountId: LEO.id, to: [LEAD.id], subject: 'Départ de Léo dans 2 jours', lines: [] },
]

function setup(accounts: readonly Account[] = ACCOUNTS) {
  const onAction = vi.fn<(accountId: string, event: LifecycleEvent) => void>()
  const titleRef = createRef<HTMLHeadingElement>()
  const space = (list: readonly Account[]) => (
    <LeadSpace titleRef={titleRef} staffMember={LEAD} accounts={list} now={NOW} inbox={INBOX} onAction={onAction} />
  )
  const view = render(space(accounts))
  return { onAction, titleRef, rerender: (list: readonly Account[]) => view.rerender(space(list)) }
}

const rowsOf = (section: RegExp) => within(screen.getByRole('region', { name: section })).getAllByRole('listitem')

describe('LeadSpace', () => {
  it('opens on a focusable title, then titled sections and the inbox', () => {
    const { titleRef } = setup()

    const headings = screen.getAllByRole('heading', { level: 2 })
    expect(headings.map((heading) => heading.textContent)).toEqual([
      'Espace de mission',
      'Mon équipe 3',
      'Arrivées en cours 2',
      'Départs à venir 2',
      'À relancer 1',
      'Boîte de réception 1',
    ])
    expect(titleRef.current).toBe(headings[0])
    expect(headings[0]).toHaveAttribute('tabindex', '-1')
    expect(screen.getByText('Départ de Léo dans 2 jours')).toBeInTheDocument()
  })

  it('lists the active team by name, with the onboarding progress of each member', () => {
    setup()

    expect(rowsOf(/Mon équipe/).map((row) => row.firstChild?.textContent)).toEqual(['Iris Blanc', 'Léo Garnier', 'Max Roy'])
    const progress = screen.getByRole('progressbar', { name: 'Prise en main de Max Roy' })
    expect(progress).toHaveAttribute('value', '3')
    expect(progress).toHaveAttribute('max', '4')
    expect(progress.parentElement).toHaveTextContent('3 sur 4')
    expect(rowsOf(/Mon équipe/)[2]).toHaveTextContent('Fermeture programmée')
  })

  it('shows the arrivals read-only, the oldest first, with their status', () => {
    setup()

    const rows = rowsOf(/Arrivées en cours/)
    expect(rows.map((row) => row.firstChild?.textContent)).toEqual(['Inès Roux', 'Noé Petit'])
    expect(rows[0]).toHaveTextContent("En cours d'examen")
    expect(rows[1]).toHaveTextContent('En attente de prise en charge')
    expect(rows[1]).toHaveTextContent('demande du 4 décembre 2026')
    expect(within(screen.getByRole('region', { name: /Arrivées en cours/ })).queryByRole('button')).not.toBeInTheDocument()
  })

  it('orders the departures by deadline, with the countdown and the reminder badge', () => {
    setup()

    const [first, second] = rowsOf(/Départs à venir/)
    expect(first).toHaveTextContent('Léo GarnierRappel envoyéFermeture le 5 décembre 2026Temps restant : 1 j 0 h')
    expect(second).toHaveTextContent('Max RoyFermeture le 14 décembre 2026Temps restant : 10 j 0 h')
  })

  it('lists the members whose onboarding has stalled for more than 2 days', () => {
    setup()

    expect(rowsOf(/À relancer/).map((row) => row.textContent)).toEqual([
      'Iris BlancPrise en main : 1 sur 4, compte actif depuis 4 jours',
    ])
  })

  it('explains each empty section', () => {
    setup([])

    for (const message of ['Aucun membre actif', 'Aucune demande en cours', 'Aucun départ programmé', 'Personne à relancer']) {
      expect(screen.getByText(message)).toBeInTheDocument()
    }
  })

  it('schedules then cancels the departure of a member from the team list', async () => {
    const user = userEvent.setup()
    const { onAction, rerender } = setup()
    const toggle = screen.getByRole('button', { name: 'Gérer le départ (Iris Blanc)' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await pasteInto(user, screen.getByLabelText('Date de fermeture'), '2026-12-20')
    await user.click(screen.getByRole('button', { name: 'Programmer la fermeture' }))
    expect(onAction).toHaveBeenLastCalledWith(IRIS.id, { type: 'schedule_closure', closeAt: isoDateToEpoch('2026-12-20'), retention: 'standard' })

    rerender([{ ...IRIS, status: 'closure_scheduled', closure: { closeAt: NOW + 16 * DAY_MS, retention: 'standard', reminderSentAt: null } }])
    expect(screen.getByRole('heading', { name: 'Fermeture programmée' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Annuler la fermeture' }))
    expect(onAction).toHaveBeenLastCalledWith(IRIS.id, { type: 'cancel_closure' })

    await user.click(toggle)
    expect(screen.queryByRole('button', { name: 'Annuler la fermeture' })).not.toBeInTheDocument()
  })
})
