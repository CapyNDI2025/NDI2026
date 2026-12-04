import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ADMIN, LEAD, NOW, SYSTEM_ACTOR } from '../../../test/lifecycle-fixtures.ts'
import { MINUTE_MS } from '../config.ts'
import { formatDateTime } from '../format.ts'
import type { AccountStatus, HistoryEntry } from '../types.ts'
import { HistoryTimeline } from './HistoryTimeline.tsx'
import type { HistoryTimelineProps } from './HistoryTimeline.tsx'

const MEMBER_ID = 'account-1'

function entry(minutesAgo: number, actorId: string, from: AccountStatus | null, to: AccountStatus, note: string | null = null): HistoryEntry {
  return { id: `entry-${minutesAgo}`, at: NOW - minutesAgo * MINUTE_MS, actorId, from, to, note }
}

const SUBMISSION = entry(90, MEMBER_ID, null, 'submitted')
const REVIEW = entry(60, ADMIN.id, 'submitted', 'in_review')
const PAUSE = entry(3, ADMIN.id, 'in_review', 'paused', 'Pièce manquante')

function renderTimeline(history: readonly HistoryEntry[], props: Omit<HistoryTimelineProps, 'history'> = {}) {
  render(<HistoryTimeline history={history} {...props} />)
  return screen.getAllByRole('listitem')
}

describe('HistoryTimeline', () => {
  it('lists the entries chronologically in an ordered list', () => {
    const items = renderTimeline([PAUSE, SUBMISSION, REVIEW])

    expect(screen.getByRole('list').tagName).toBe('OL')
    expect(items.map((item) => item.querySelector('p')?.firstChild?.textContent)).toEqual([
      'Demande déposée',
      'Prise en charge par le QG',
      'Examen mis en pause',
    ])
  })

  it('renders an empty list without history', () => {
    render(<HistoryTimeline history={[]} />)

    expect(screen.getByRole('list')).toBeEmptyDOMElement()
  })

  it.each([
    [null, 'submitted', 'Demande déposée', 'neutral'],
    ['paused', 'in_review', 'Examen repris', 'neutral'],
    ['submitted', 'active', 'Demande validée', 'positive'],
    ['paused', 'rejected', 'Demande refusée', 'danger'],
    ['active', 'closure_scheduled', 'Fermeture planifiée', 'warning'],
    ['closure_scheduled', 'active', 'Fermeture annulée', 'neutral'],
    ['closure_scheduled', 'closed', 'Compte clôturé', 'neutral'],
  ] as const)('marks the move from %s to %s as « %s », in the %s tone', (from, to, title, tone) => {
    const [item] = renderTimeline([entry(5, ADMIN.id, from, to)])

    expect(item).toHaveTextContent(title)
    expect(item).toHaveAttribute('data-tone', tone)
    expect(item?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('names each actor with a decorative avatar when the people are known', () => {
    const items = renderTimeline([SUBMISSION, REVIEW, entry(1, SYSTEM_ACTOR.id, 'closure_scheduled', 'closed')], {
      staff: [ADMIN, LEAD],
      memberName: 'Léa Martin',
    })

    expect(items[0]).toHaveTextContent('Par Léa Martin, membre')
    expect(items[1]).toHaveTextContent('Par Camille Durand, QG')
    expect(items[2]).toHaveTextContent('Par Système')
    const avatar = within(items[1] as HTMLElement).getByText('CD')
    expect(avatar.parentElement).toHaveAttribute('aria-hidden', 'true')
  })

  it.each([
    ['without names', {}],
    ['with a staff list that misses the actor', { staff: [LEAD] }],
  ])('falls back on the role %s', (_, props) => {
    const items = renderTimeline([SUBMISSION, REVIEW], props)

    expect(items[0]).toHaveTextContent('Par Membre')
    expect(items[1]).toHaveTextContent('Par QG')
  })

  it('tells the elapsed time relative to now, with the full date in the time element', () => {
    renderTimeline([PAUSE], { now: NOW })
    const time = screen.getByText('il y a 3 min')

    expect(time.tagName).toBe('TIME')
    expect(time).toHaveAttribute('dateTime', new Date(PAUSE.at).toISOString())
    expect(time).toHaveAttribute('title', formatDateTime(PAUSE.at))
  })

  it('keeps the full date when now is unknown', () => {
    renderTimeline([PAUSE])

    expect(screen.getByText(formatDateTime(PAUSE.at)).tagName).toBe('TIME')
  })

  it('highlights the reason of a pause, and only when there is one', () => {
    const [submitted, paused] = renderTimeline([SUBMISSION, PAUSE])

    expect(paused).toHaveTextContent('Motif : Pièce manquante')
    expect(within(paused as HTMLElement).getByText('Pièce manquante').tagName).toBe('P')
    expect(submitted).not.toHaveTextContent('Motif')
  })
})
