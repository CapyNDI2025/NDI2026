import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { plannedMilestones } from '../closure-timeline.ts'
import { DAY_MS, REMINDER_BEFORE_MS } from '../config.ts'
import { NOW } from '../../../test/lifecycle-fixtures.ts'
import { RetentionTimeline } from './RetentionTimeline.tsx'

const CLOSE_AT = NOW + 10 * DAY_MS
const SENT_AT = CLOSE_AT - REMINDER_BEFORE_MS

describe('RetentionTimeline', () => {
  it('renders the milestones as an ordered list of full sentences', () => {
    render(<RetentionTimeline milestones={plannedMilestones(NOW, CLOSE_AT, 'standard', null)} />)
    const items = within(screen.getByRole('list', { name: 'Calendrier du départ' })).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual([
      "Aujourd'hui, 4 décembre 2026",
      'Rappel J-2 prévu le 12 décembre 2026',
      'Fermeture du compte le 14 décembre 2026',
      'Purge définitive des données le 13 janvier 2027',
    ])
    expect(screen.getByRole('list').tagName).toBe('OL')
  })

  it('flags each milestone for styling and checks the sent reminder', () => {
    render(<RetentionTimeline milestones={plannedMilestones(SENT_AT + 1, CLOSE_AT, 'standard', SENT_AT)} />)
    const reminder = screen.getByText(/^Rappel J-2 envoyé le/).closest('li')
    expect(reminder).toHaveAttribute('data-milestone', 'reminder')
    expect(reminder).toHaveAttribute('data-done', 'true')
    expect(screen.getByText(/^Aujourd'hui/).closest('li')).toHaveAttribute('data-done', 'false')
  })

  it('updates the purge milestone live when the retention changes', () => {
    const { rerender } = render(<RetentionTimeline milestones={plannedMilestones(NOW, CLOSE_AT, 'standard', null)} />)
    rerender(<RetentionTimeline milestones={plannedMilestones(NOW, CLOSE_AT, 'extended', null)} />)
    expect(screen.getByText('Purge définitive des données le 14 décembre 2027')).toBeInTheDocument()
  })
})
