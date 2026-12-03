import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { makeAccount, NOW } from '../../../test/lifecycle-fixtures.ts'
import { formatDateTime } from '../format.ts'
import { trackerView } from '../tracker.ts'
import type { HistoryEntry } from '../types.ts'
import { StatusTracker } from './StatusTracker.tsx'

const HISTORY: readonly HistoryEntry[] = [
  { id: 'e3', at: NOW + 3000, actorId: 'staff-admin', from: 'in_review', to: 'paused', note: 'Pièce manquante' },
  { id: 'e1', at: NOW, actorId: 'account-1', from: null, to: 'submitted', note: null },
  { id: 'e2', at: NOW + 1000, actorId: 'staff-admin', from: 'submitted', to: 'in_review', note: null },
]

function renderTracker(status: 'in_review' | 'paused' | 'closed') {
  const account = makeAccount({ status, history: HISTORY })
  return render(<StatusTracker view={trackerView(account)} history={account.history} />)
}

describe('StatusTracker', () => {
  it('renders an ordered list of four steps with text states', () => {
    renderTracker('in_review')
    const steps = within(screen.getByRole('list', { name: 'Étapes de la demande' })).getAllByRole('listitem')
    expect(steps).toHaveLength(4)
    expect(within(steps[0] as HTMLElement).getByText(/terminé/)).toBeInTheDocument()
    expect(within(steps[1] as HTMLElement).getByText(/en cours/)).toBeInTheDocument()
    expect(within(steps[2] as HTMLElement).getByText(/à venir/)).toBeInTheDocument()
  })

  it('flags the current step with aria-current', () => {
    renderTracker('in_review')
    const current = document.querySelector('[aria-current="step"]')
    expect(current).toHaveTextContent('Examen par le QG')
    expect(document.querySelectorAll('[aria-current="step"]')).toHaveLength(1)
  })

  it('flags the blocked step and announces the pause reason', () => {
    renderTracker('paused')
    expect(document.querySelector('[aria-current="step"]')).toHaveTextContent(/Examen par le QG : bloqué/)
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

  it('lists the history chronologically in a collapsible section', () => {
    renderTracker('paused')
    const details = screen.getByText('Historique de ma demande').closest('details')
    expect(details).not.toHaveAttribute('open')
    const items = within(details as HTMLElement).getAllByRole('listitem', { hidden: true })
    expect(items.map((item) => item.textContent)).toEqual([
      `${formatDateTime(NOW)}Demande envoyée`,
      `${formatDateTime(NOW + 1000)}En cours d'examen`,
      `${formatDateTime(NOW + 3000)}En pausePièce manquante`,
    ])
  })
})
