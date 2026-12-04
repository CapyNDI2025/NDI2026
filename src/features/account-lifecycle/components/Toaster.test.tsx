import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { NOW } from '../../../test/lifecycle-fixtures.ts'
import { formatDateTime } from '../format.ts'
import { TOAST_DURATION_MS } from '../toasts.ts'
import type { ToastTimers } from '../toasts.ts'
import type { Notification, NotificationKind } from '../types.ts'
import { Inbox } from './Inbox.tsx'
import { Toaster } from './Toaster.tsx'

type User = ReturnType<typeof userEvent.setup>

const MEMBER = 'account-1'
const SECOND = 1_000

/** Minuteurs factices injectés : le temps n'avance que par `advance`. */
function manualTimers() {
  let now = 0
  let lastId = 0
  const pending = new Map<number, { readonly due: number; readonly run: () => void }>()
  const timers: ToastTimers = {
    now: () => now,
    setTimeout: (run, ms) => {
      lastId += 1
      pending.set(lastId, { due: now + ms, run })
      return lastId
    },
    clearTimeout: (id) => {
      pending.delete(id)
    },
  }
  const advance = (ms: number) =>
    act(() => {
      now += ms
      for (const [id, timer] of pending) {
        if (timer.due <= now) {
          pending.delete(id)
          timer.run()
        }
      }
    })
  return { timers, advance }
}

const toastFor = (id: string, kind: NotificationKind = 'request_paused', to: readonly string[] = [MEMBER]): Notification => ({
  id,
  at: NOW,
  kind,
  accountId: MEMBER,
  to,
  subject: `Sujet ${id}`,
  lines: [`Corps ${id}`],
})

interface PageProps {
  readonly notifications: readonly Notification[]
  readonly inbox: boolean
  readonly timers: ToastTimers
}

/** La vraie boîte de réception, plus un `<details>` étranger (historique du suivi) que « Voir » doit ignorer. */
function Page({ notifications, inbox, timers }: PageProps) {
  return (
    <>
      <details>
        <summary>Historique de la demande</summary>
      </details>
      {inbox && <Inbox notifications={notifications.filter(({ to }) => to.includes(MEMBER))} />}
      <button type="button">Avant</button>
      <Toaster notifications={notifications} recipientId={MEMBER} timers={timers} />
    </>
  )
}

function setup(initial: readonly Notification[] = [], inbox = true) {
  const { timers, advance } = manualTimers()
  const user = userEvent.setup({ delay: null })
  let current = initial
  const { rerender } = render(<Page notifications={current} inbox={inbox} timers={timers} />)
  const push = (...added: readonly Notification[]) => {
    current = [...current, ...added]
    rerender(<Page notifications={current} inbox={inbox} timers={timers} />)
  }
  /** Le focus part du bouton « Avant » et entre au clavier dans la pile, sur « Voir ». */
  const tabIntoToasts = async () => {
    const before = screen.getByRole('button', { name: 'Avant' })
    await user.click(before)
    await user.tab()
    return before
  }
  return { user, push, advance, tabIntoToasts }
}

const toastList = () => screen.queryByRole('list', { name: 'Nouveaux messages' })
const inToasts = () => within(screen.getByRole('list', { name: 'Nouveaux messages' }))
const subjects = () => inToasts().getAllByText(/^Sujet/).map((node) => node.textContent)
const announcements = () => screen.getByRole('status')

describe('Toaster', () => {
  it('raises no toast for the messages already there on load, nor for another recipient', () => {
    const { push } = setup([toastFor('old')])
    expect(toastList()).not.toBeInTheDocument()
    expect(announcements()).toBeEmptyDOMElement()

    push(toastFor('other', 'request_received', ['staff-admin']))
    expect(toastList()).not.toBeInTheDocument()
  })

  it('shows a new message with its time and announces each toast once, without re-reading the others', () => {
    const { push } = setup()
    push(toastFor('a'))
    const toast = inToasts().getByRole('listitem')
    expect(within(toast).getByText('Sujet a')).toBeInTheDocument()
    expect(within(toast).getByText(formatDateTime(NOW))).toHaveAttribute('dateTime', new Date(NOW).toISOString())
    expect(within(toast).getByRole('button', { name: 'Voir', description: 'Sujet a' })).toBeInTheDocument()
    expect(within(toast).getByRole('button', { name: 'Fermer', description: 'Sujet a' })).toBeInTheDocument()

    push(toastFor('b', 'activation_recap'), toastFor('c', 'account_closed'))
    expect(announcements()).toHaveAttribute('aria-live', 'polite')
    expect(announcements()).toHaveAttribute('aria-atomic', 'false')
    expect(within(announcements()).getAllByText(/^Nouveau message/).map((node) => node.textContent)).toEqual([
      'Nouveau message : Sujet c. ',
      'Nouveau message : Sujet b. ',
      'Nouveau message : Sujet a. ',
    ])
    expect(subjects()).toEqual(['Sujet a', 'Sujet b', 'Sujet c'])
  })

  it('keeps three toasts at most, the oldest giving way', () => {
    const { push } = setup()
    push(toastFor('a'), toastFor('b'))
    push(toastFor('c'), toastFor('d'))
    expect(subjects()).toEqual(['Sujet b', 'Sujet c', 'Sujet d'])
  })

  it('lets a toast expire after its duration', () => {
    const { push, advance } = setup()
    push(toastFor('a'))
    advance(TOAST_DURATION_MS - 1)
    expect(subjects()).toEqual(['Sujet a'])
    advance(1)
    expect(toastList()).not.toBeInTheDocument()
  })

  it('freezes the countdown of the whole stack while hovered, then resumes where it stopped', async () => {
    const { user, push, advance } = setup()
    push(toastFor('a'))
    advance(4 * SECOND)
    await user.hover(inToasts().getByText('Sujet a'))
    advance(10 * SECOND)
    await user.unhover(inToasts().getByText('Sujet a'))
    advance(1 * SECOND)
    await user.hover(inToasts().getByText('Sujet a'))
    advance(10 * SECOND)
    await user.unhover(inToasts().getByText('Sujet a'))
    advance(1 * SECOND - 1)
    expect(subjects()).toEqual(['Sujet a'])
    advance(1)
    expect(toastList()).not.toBeInTheDocument()
  })

  it('freezes the countdown while the focus is in a toast, and only then', async () => {
    const { user, push, advance, tabIntoToasts } = setup([], false)
    push(toastFor('a'))
    await tabIntoToasts()
    expect(screen.getByRole('button', { name: 'Voir' })).toHaveFocus()
    await user.tab()
    advance(10 * SECOND)
    expect(subjects()).toEqual(['Sujet a'])

    await user.tab()
    advance(TOAST_DURATION_MS)
    expect(toastList()).not.toBeInTheDocument()
  })

  it.each([
    ['the close button', (user: User) => user.click(screen.getByRole('button', { name: 'Fermer' }))],
    ['Escape', (user: User) => user.keyboard('{Escape}')],
  ])('closes with %s, gives the focus back and does not leave the stack paused', async (_, closeToast) => {
    const { user, push, advance, tabIntoToasts } = setup()
    push(toastFor('a'))
    const before = await tabIntoToasts()
    await user.hover(inToasts().getByText('Sujet a'))
    await closeToast(user)
    expect(toastList()).not.toBeInTheDocument()
    expect(before).toHaveFocus()

    push(toastFor('b'))
    advance(TOAST_DURATION_MS)
    expect(toastList()).not.toBeInTheDocument()
  })

  it('closes a toast clicked straight away, with no focus to give back', async () => {
    const { user, push } = setup()
    push(toastFor('a'))
    await user.click(screen.getByRole('button', { name: 'Fermer' }))
    expect(toastList()).not.toBeInTheDocument()
    expect(document.body).toHaveFocus()
  })

  it('keeps the toast on any other key', async () => {
    const { user, push, tabIntoToasts } = setup()
    push(toastFor('a'))
    await tabIntoToasts()
    await user.keyboard('{ArrowDown}')
    expect(subjects()).toEqual(['Sujet a'])
  })

  it('resumes the countdown when the focused toast is pushed out by newer ones', async () => {
    const { push, advance, tabIntoToasts } = setup()
    push(toastFor('a'))
    await tabIntoToasts()
    push(toastFor('b'), toastFor('c'), toastFor('d'))
    expect(subjects()).toEqual(['Sujet b', 'Sujet c', 'Sujet d'])
    advance(TOAST_DURATION_MS)
    expect(toastList()).not.toBeInTheDocument()
  })

  it('moves the focus to the message in the inbox with « Voir », not to another disclosure', async () => {
    const { user, push, tabIntoToasts } = setup([toastFor('old')])
    push(toastFor('a', 'closure_reminder'))
    await tabIntoToasts()
    await user.keyboard('{Enter}')
    expect(toastList()).not.toBeInTheDocument()
    const entry = screen.getByText('Sujet a', { selector: 'span' }).closest('summary')
    expect(entry).toHaveFocus()
  })

  it('gives the focus back when the message is no longer in the inbox', async () => {
    const { user, push, tabIntoToasts } = setup([], false)
    push(toastFor('a'))
    const before = await tabIntoToasts()
    await user.keyboard('{Enter}')
    expect(toastList()).not.toBeInTheDocument()
    expect(before).toHaveFocus()
  })
})
