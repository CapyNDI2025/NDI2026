import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { SESSION_KEY } from '../config.ts'
import { formatDateTime } from '../format.ts'
import { formatFullDate } from '../inbox-view.ts'
import type { Notification } from '../types.ts'
import { ADMIN, NOW, STAFF, makeAccount } from '../../../test/lifecycle-fixtures.ts'
import { Inbox } from './Inbox.tsx'

const MEMBER = makeAccount()
const READ_KEY = `ndi2026.account-lifecycle.inbox-read.${MEMBER.id}`

const FIRST: Notification = {
  id: 'notif-1',
  at: NOW,
  kind: 'request_received',
  accountId: MEMBER.id,
  to: [MEMBER.id, ADMIN.id],
  subject: 'Nouvelle demande',
  lines: ['Léa Martin demande un accès.', 'Mission : Namib.'],
}

const SECOND: Notification = {
  id: 'notif-2',
  at: NOW + 3_600_000,
  kind: 'request_paused',
  accountId: MEMBER.id,
  to: [MEMBER.id],
  subject: 'Votre demande est en pause',
  lines: ['Relance.', 'Relance.'],
}

const RECAP: Notification = {
  id: 'notif-3',
  at: NOW + 7_200_000,
  kind: 'activation_recap',
  accountId: MEMBER.id,
  to: [MEMBER.id],
  subject: "Récapitulatif d'activation",
  lines: ['Bonjour Léa, votre compte est activé.'],
}

const toggleOf = (subject: string) => screen.getByRole('button', { name: new RegExp(subject) })
const counter = () => screen.getByText(/non lus?$|tout est lu/)
const filter = (name: string) => screen.getByRole('button', { name })
const subjects = () => screen.queryAllByRole('listitem').map((item) => item.querySelector('button')?.textContent)

function setup(notifications: readonly Notification[] = [FIRST, SECOND], viewerId = MEMBER.id) {
  const user = userEvent.setup()
  const view = render(<Inbox notifications={notifications} viewerId={viewerId} staff={STAFF} accounts={[MEMBER]} />)
  return { user, ...view }
}

beforeEach(() => {
  sessionStorage.clear()
})

describe('Inbox', () => {
  it('keeps the total in the title, a shortcut target, and announces the unread count beside it', () => {
    setup()

    const title = screen.getByRole('heading', { name: 'Boîte de réception 2' })
    expect(title).toHaveAttribute('data-shortcut', 'inbox')
    expect(counter()).toHaveTextContent('2 non lus')
    expect(counter()).toHaveAttribute('aria-live', 'polite')
  })

  it('shows each message as a collapsed toggle with an unread mark, its subject and its date', () => {
    setup([FIRST])

    const toggle = toggleOf(FIRST.subject)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveTextContent(`Non lu : ${FIRST.subject}${formatDateTime(NOW)}`)
    expect(toggle.querySelector('time')).toHaveAttribute('dateTime', new Date(NOW).toISOString())
    expect(document.getElementById(String(toggle.getAttribute('aria-controls')))).toHaveAttribute('inert')
  })

  it('opens a message as an e-mail, marks it read for this user, then closes it', async () => {
    const { user } = setup()

    await user.click(toggleOf(FIRST.subject))
    const toggle = toggleOf(FIRST.subject)
    const mail = within(document.getElementById(String(toggle.getAttribute('aria-controls'))) as HTMLElement)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(toggle).not.toHaveTextContent('Non lu')
    for (const header of ["De : QG de l'expédition", 'À : Léa Martin (vous), Camille Durand', `Objet : ${FIRST.subject}`]) {
      expect(mail.getByText((_text, element) => element?.textContent === header)).toBeInTheDocument()
    }
    expect(mail.getByText((_text, element) => element?.textContent === `Date : ${formatFullDate(NOW)}`)).toBeInTheDocument()
    expect(counter()).toHaveTextContent('1 non lu')
    expect(sessionStorage.getItem(READ_KEY)).toBe(JSON.stringify([FIRST.id]))

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(counter()).toHaveTextContent('1 non lu')
  })

  it('renders the body lines as paragraphs, identical lines included', () => {
    setup([SECOND])

    expect(screen.getAllByText('Relance.')).toHaveLength(2)
  })

  it('marks every message as read at once', async () => {
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Tout marquer comme lu' }))
    expect(counter()).toHaveTextContent('tout est lu')
    expect(screen.queryByText(/Non lu :/)).not.toBeInTheDocument()
  })

  it('filters with pressed buttons, keeping a message opened under « Non lus » in view until the filter changes', async () => {
    const { user } = setup([FIRST, SECOND, RECAP])

    expect(filter('Tout')).toHaveAttribute('aria-pressed', 'true')
    await user.click(filter('Décisions'))
    expect(filter('Décisions')).toHaveAttribute('aria-pressed', 'true')
    expect(filter('Tout')).toHaveAttribute('aria-pressed', 'false')
    expect(subjects()).toEqual([expect.stringContaining(SECOND.subject), expect.stringContaining(RECAP.subject)])

    await user.click(filter('Non lus'))
    await user.click(toggleOf(FIRST.subject))
    expect(subjects()).toHaveLength(3)

    await user.click(filter('Tout'))
    expect(toggleOf(FIRST.subject)).toHaveAttribute('aria-expanded', 'false')
    await user.click(filter('Non lus'))
    expect(subjects()).toEqual([expect.stringContaining(SECOND.subject), expect.stringContaining(RECAP.subject)])

    await user.click(filter('Fermeture'))
    expect(screen.getByText('Aucun message')).toBeInTheDocument()
  })

  it('restores the read state of the session user', () => {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ userId: MEMBER.id }))
    sessionStorage.setItem(READ_KEY, JSON.stringify([FIRST.id]))
    render(<Inbox notifications={[FIRST, SECOND]} />)

    expect(counter()).toHaveTextContent('1 non lu')
    expect(screen.getByText((_text, element) => element?.textContent === 'À : vous, 1 autre destinataire')).toBeInTheDocument()

  })

  it('works without a session or a directory', () => {
    render(<Inbox notifications={[SECOND]} />)

    expect(screen.getByText((_text, element) => element?.textContent === 'À : 1 autre destinataire')).toBeInTheDocument()
  })

  it('shows an empty message when there is no notification', () => {
    setup([])

    expect(screen.getByText('Aucun message')).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })
})
