import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { makeAccount, NOW, STAFF } from '../../../test/lifecycle-fixtures.ts'
import { MINUTE_MS } from '../config.ts'
import shared from '../shared.module.css'
import { trackerView } from '../tracker.ts'
import type { HistoryEntry } from '../types.ts'
import { StatusTracker } from './StatusTracker.tsx'

const HISTORY: readonly HistoryEntry[] = [
  { id: 'e3', at: NOW + 3000, actorId: 'staff-admin', from: 'in_review', to: 'paused', note: 'Pièce manquante' },
  { id: 'e1', at: NOW, actorId: 'account-1', from: null, to: 'submitted', note: null },
  { id: 'e2', at: NOW + 1000, actorId: 'staff-admin', from: 'submitted', to: 'in_review', note: null },
]

function renderTracker(status: 'submitted' | 'in_review' | 'paused' | 'rejected' | 'closed') {
  const account = makeAccount({ status, history: HISTORY })
  return render(<StatusTracker view={trackerView(account)} history={account.history} />)
}

describe('StatusTracker', () => {
  it('renders an ordered list of four steps with text states', () => {
    renderTracker('in_review')
    const steps = within(screen.getByRole('list', { name: 'Étapes de la demande' })).getAllByRole('listitem')
    expect(steps).toHaveLength(4)
    expect(steps[0]).toHaveTextContent(/terminé/)
    expect(steps[1]).toHaveTextContent(/en cours/)
    expect(steps[2]).toHaveTextContent(/à venir/)
  })

  it.each([
    ['submitted', 'Examen par le QG : en attente de prise en charge'],
    ['in_review', 'Examen par le QG : en cours'],
    ['paused', 'Examen par le QG : en pause, reprise possible'],
    ['rejected', 'Validation du compte : refusée, décision définitive'],
  ] as const)('flags the current step of a %s request with aria-current, read as « %s »', (status, reading) => {
    renderTracker(status)
    expect(document.querySelector('[aria-current="step"]')).toHaveTextContent(reading)
    expect(document.querySelectorAll('[aria-current="step"]')).toHaveLength(1)
  })

  it('shows the state of each step as visible text, not only to screen readers', () => {
    renderTracker('submitted')
    const state = screen.getByText(': en attente de prise en charge')
    expect(state.closest('[aria-current="step"]')).toHaveTextContent('Examen par le QG')
    expect(state).not.toHaveClass(String(shared.srOnly))
  })

  it('announces the pause reason', () => {
    renderTracker('paused')
    const live = document.querySelector('[aria-live="polite"]')
    expect(live).toHaveTextContent('En pause')
    expect(live).toHaveTextContent('Motif : Pièce manquante')
  })

  it('announces only the status label when there is no reason', () => {
    renderTracker('in_review')
    const live = document.querySelector('[aria-live="polite"]')
    expect(live).toHaveTextContent("En cours d'examen")
    expect(live).not.toHaveTextContent('Motif')
  })

  it('has no current step once the account is closed', () => {
    renderTracker('closed')
    expect(document.querySelector('[aria-current="step"]')).toBeNull()
  })

  it('lists the history as a chronological timeline in a collapsible section', () => {
    renderTracker('paused')
    const details = screen.getByRole('group')
    expect(details).not.toHaveAttribute('open')
    const items = within(details).getAllByRole('listitem', { hidden: true })
    expect(items.map((item) => item.querySelector('time')?.dateTime)).toEqual(
      [NOW, NOW + 1000, NOW + 3000].map((at) => new Date(at).toISOString()),
    )
    expect(items[2]).toHaveTextContent('Motif : Pièce manquante')
  })

  it('hands the clock and the people over to the timeline', () => {
    const account = makeAccount({ status: 'paused', history: HISTORY })
    render(
      <StatusTracker view={trackerView(account)} history={HISTORY} now={NOW + 3000 + 5 * MINUTE_MS} staff={STAFF} memberName="Léa Martin" />,
    )
    const details = screen.getByRole('group')

    expect(within(details).getAllByText('il y a 5 min')).toHaveLength(HISTORY.length)
    expect(details).toHaveTextContent('Par Léa Martin, membre')
    expect(details).toHaveTextContent('Par Camille Durand, QG')
  })

  it('titles the history neutrally, since staff read it too', () => {
    renderTracker('in_review')
    expect(screen.getByText('Historique de la demande')).toBeInTheDocument()
  })

  it('uses a custom region label when provided', () => {
    render(<StatusTracker view={trackerView(makeAccount())} history={[]} label="Suivi de la demande de Léa" />)
    expect(screen.getByRole('region', { name: 'Suivi de la demande de Léa' })).toBeInTheDocument()
  })
})
