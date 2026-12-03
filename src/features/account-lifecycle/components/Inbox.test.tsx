import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { formatDateTime } from '../format.ts'
import type { Notification } from '../types.ts'
import { NOW } from '../../../test/lifecycle-fixtures.ts'
import { Inbox } from './Inbox.tsx'

const FIRST: Notification = {
  id: 'notif-1',
  at: NOW,
  kind: 'request_received',
  accountId: 'account-1',
  to: ['staff-admin'],
  subject: 'Nouvelle demande',
  lines: ['Léa Martin demande un accès.', 'Mission : Namib.'],
}

const SECOND: Notification = {
  id: 'notif-2',
  at: NOW + 3_600_000,
  kind: 'review_started',
  accountId: 'account-1',
  to: ['account-1'],
  subject: 'Examen en cours',
  lines: ['Votre demande est prise en charge.'],
}

describe('Inbox', () => {
  it('shows the title with the number of messages', () => {
    render(<Inbox notifications={[FIRST, SECOND]} />)

    expect(screen.getByRole('heading', { name: /Boîte de réception/ })).toHaveTextContent('2')
  })

  it('renders each message as a details element whose summary shows subject and date', () => {
    render(<Inbox notifications={[FIRST]} />)

    const summary = screen.getByText(FIRST.subject).closest('summary')
    expect(summary).not.toBeNull()
    expect(summary?.parentElement?.tagName).toBe('DETAILS')
    expect(summary).toHaveTextContent(formatDateTime(NOW))
    expect(summary?.querySelector('time')).toHaveAttribute('dateTime', new Date(NOW).toISOString())
  })

  it('renders the body lines as paragraphs inside the details element', () => {
    render(<Inbox notifications={[FIRST]} />)

    const details = screen.getByText(FIRST.subject).closest('details')
    const paragraphs = details?.querySelectorAll('p') ?? []
    expect(Array.from(paragraphs).map((p) => p.textContent)).toEqual([...FIRST.lines])
  })

  it('keeps the order it receives', () => {
    render(<Inbox notifications={[SECOND, FIRST]} />)

    const subjects = screen.getAllByRole('listitem').map((item) => item.querySelector('summary')?.textContent)
    expect(subjects[0]).toContain(SECOND.subject)
    expect(subjects[1]).toContain(FIRST.subject)
  })

  it('renders identical lines as separate paragraphs', () => {
    const repeated: Notification = { ...FIRST, lines: ['Relance.', 'Relance.'] }
    render(<Inbox notifications={[repeated]} />)

    const details = screen.getByText(FIRST.subject).closest('details')
    expect(details?.querySelectorAll('p')).toHaveLength(2)
  })

  it('shows an empty message when there is no notification', () => {
    render(<Inbox notifications={[]} />)

    expect(screen.getByText('Aucun message')).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })
})
