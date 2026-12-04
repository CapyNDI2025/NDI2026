import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DAY_MS, HOUR_MS } from '../config.ts'
import { formatDate } from '../format.ts'
import type { Account, RetentionPolicy } from '../types.ts'
import { makeAccount, NOW } from '../../../test/lifecycle-fixtures.ts'
import { ClosurePanel } from './ClosurePanel.tsx'

const EARLIEST = '2026-12-07'
const CLOSE_AT = NOW + 10 * DAY_MS

interface PanelOptions {
  readonly now?: number
  readonly canManage?: boolean
  readonly countdown?: string | null
  readonly earliestDate?: string
  readonly busy?: boolean
}

function renderPanel(account: Account, options: PanelOptions = {}) {
  const onSchedule = vi.fn<(closeAt: number, retention: RetentionPolicy) => void>()
  const onCancel = vi.fn<() => void>()
  const view = render(
    <ClosurePanel
      account={account}
      now={options.now ?? NOW}
      earliestDate={options.earliestDate ?? EARLIEST}
      countdown={options.countdown === undefined ? '9 j 23 h' : options.countdown}
      canManage={options.canManage ?? true}
      busy={options.busy}
      onSchedule={onSchedule}
      onCancel={onCancel}
    />,
  )
  return { onSchedule, onCancel, container: view.container }
}

function rerenderProps() {
  return {
    now: NOW,
    earliestDate: EARLIEST,
    countdown: null,
    canManage: true,
    onSchedule: vi.fn<(closeAt: number, retention: RetentionPolicy) => void>(),
    onCancel: vi.fn<() => void>(),
  }
}

const active = makeAccount({ status: 'active', login: 'lea.martin' })

function timelineTexts() {
  const items = within(screen.getByRole('list', { name: 'Calendrier du départ' })).getAllByRole('listitem')
  return items.map((item) => item.textContent)
}

function scheduled(reminderSentAt: number | null, retention: 'standard' | 'extended' = 'standard') {
  return makeAccount({
    status: 'closure_scheduled',
    closure: { closeAt: CLOSE_AT, retention, reminderSentAt },
  })
}

describe('ClosurePanel', () => {
  it('renders nothing for statuses other than active, closure_scheduled and closed', () => {
    const { container } = renderPanel(makeAccount({ status: 'in_review' }), { countdown: null })
    expect(container).toBeEmptyDOMElement()
  })

  it.each([
    ['form', active, 'Programmer la fermeture'],
    ['scheduled banner', scheduled(null), 'Annuler la fermeture'],
  ] as const)('disables the %s button while an action is running', (_, account, name) => {
    renderPanel(account, { busy: true })
    expect(screen.getByRole('button', { name })).toBeDisabled()
  })

  it('renders nothing for an active account when the user cannot manage', () => {
    const { container } = renderPanel(active, { canManage: false, countdown: null })
    expect(container).toBeEmptyDOMElement()
  })

  it('shows the form, named by its heading, with min date and standard retention by default', () => {
    renderPanel(active)
    expect(screen.getByRole('form', { name: 'Départ maîtrisé' })).toBeInTheDocument()
    const input = screen.getByLabelText('Date de fermeture')
    expect(input).toHaveAttribute('type', 'date')
    expect(input).toHaveAttribute('min', EARLIEST)
    expect(screen.getByRole('radio', { name: 'Standard : 30 jours' })).toBeChecked()
    expect(screen.getByRole('group', { name: 'Conservation des données' })).toHaveAccessibleDescription(
      /supprimées définitivement 30 jours après la fermeture/,
    )
  })

  it('schedules the closure with the chosen date and retention', async () => {
    const user = userEvent.setup()
    const { onSchedule } = renderPanel(active)
    fireEvent.change(screen.getByLabelText('Date de fermeture'), { target: { value: '2026-12-20' } })
    await user.click(screen.getByRole('radio', { name: 'Longue : 1 an' }))
    expect(screen.getByRole('group', { name: 'Conservation des données' })).toHaveAccessibleDescription(
      /supprimées définitivement 365 jours après la fermeture/,
    )
    await user.click(screen.getByRole('button', { name: 'Programmer la fermeture' }))
    expect(onSchedule).toHaveBeenCalledExactlyOnceWith(Date.UTC(2026, 11, 20), 'extended')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('accepts the earliest date itself', async () => {
    const user = userEvent.setup()
    const { onSchedule } = renderPanel(active)
    fireEvent.change(screen.getByLabelText('Date de fermeture'), { target: { value: EARLIEST } })
    await user.click(screen.getByRole('button', { name: 'Programmer la fermeture' }))
    expect(onSchedule).toHaveBeenCalledExactlyOnceWith(Date.UTC(2026, 11, 7), 'standard')
  })

  it('previews the timeline live from the earliest date, then the chosen date and retention', async () => {
    const user = userEvent.setup()
    renderPanel(active)
    expect(timelineTexts()).toEqual([
      `Aujourd'hui, ${formatDate(NOW)}`,
      `Rappel J-2 prévu le ${formatDate(Date.UTC(2026, 11, 5))}`,
      `Fermeture du compte le ${formatDate(Date.UTC(2026, 11, 7))}`,
      `Purge définitive des données le ${formatDate(Date.UTC(2027, 0, 6))}`,
    ])
    fireEvent.change(screen.getByLabelText('Date de fermeture'), { target: { value: '2026-12-20' } })
    await user.click(screen.getByRole('radio', { name: 'Longue : 1 an' }))
    expect(timelineTexts().slice(2)).toEqual([
      `Fermeture du compte le ${formatDate(Date.UTC(2026, 11, 20))}`,
      `Purge définitive des données le ${formatDate(Date.UTC(2027, 11, 20))}`,
    ])
  })

  it('refuses an empty date with a linked error', async () => {
    const user = userEvent.setup()
    const { onSchedule } = renderPanel(active)
    await user.click(screen.getByRole('button', { name: 'Programmer la fermeture' }))
    const input = screen.getByLabelText('Date de fermeture')
    expect(onSchedule).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Choisissez une date de fermeture.')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id)
  })

  it('refuses a date before the earliest date', async () => {
    const user = userEvent.setup()
    const { onSchedule } = renderPanel(active)
    fireEvent.change(screen.getByLabelText('Date de fermeture'), { target: { value: '2026-12-06' } })
    await user.click(screen.getByRole('button', { name: 'Programmer la fermeture' }))
    expect(onSchedule).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent(`au plus tôt le ${formatDate(Date.UTC(2026, 11, 7))}`)
  })

  it.each([
    ['an empty date', ''],
    ['a date before the earliest date', '2026-12-06'],
  ])('moves focus to the date field after refusing %s, at every attempt', async (_, value) => {
    const user = userEvent.setup()
    renderPanel(active)
    const input = screen.getByLabelText('Date de fermeture')
    const submit = screen.getByRole('button', { name: 'Programmer la fermeture' })
    const describedAtFocus: Array<string | null> = []
    input.addEventListener('focus', () => describedAtFocus.push(input.getAttribute('aria-describedby')))
    fireEvent.change(input, { target: { value } })

    await user.click(submit)
    expect(input).toHaveFocus()

    await user.click(submit)
    expect(input).toHaveFocus()
    const errorId = screen.getByRole('alert').id
    expect(describedAtFocus).toEqual([errorId, errorId])
  })

  it('clears the error once the date changes', async () => {
    const user = userEvent.setup()
    renderPanel(active)
    await user.click(screen.getByRole('button', { name: 'Programmer la fermeture' }))
    expect(screen.getByRole('alert')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Date de fermeture'), { target: { value: '2026-12-20' } })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('skips the lower bound check when earliestDate is not a valid date', async () => {
    const user = userEvent.setup()
    const { onSchedule } = renderPanel(active, { earliestDate: "n'importe quoi", countdown: null })
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Date de fermeture'), { target: { value: '2026-12-20' } })
    await user.click(screen.getByRole('button', { name: 'Programmer la fermeture' }))
    expect(onSchedule).toHaveBeenCalledOnce()
  })

  it('shows the scheduled banner with date, countdown, retention and planned reminder', async () => {
    const user = userEvent.setup()
    const { onCancel } = renderPanel(scheduled(null))
    expect(screen.getByText(formatDate(CLOSE_AT))).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('9 j 23 h')
    expect(screen.getByText('Fermeture dans')).toBeInTheDocument()
    expect(screen.getByText('Standard : 30 jours')).toBeInTheDocument()
    expect(screen.getByText('Rappel prévu 2 jours avant')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Annuler la fermeture' }))
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it.each([
    ['calm', NOW],
    ['reminder', CLOSE_AT - 2 * DAY_MS],
    ['imminent', CLOSE_AT - HOUR_MS],
  ])('wraps the countdown in a %s ring hidden from assistive technologies', (urgency, now) => {
    renderPanel(scheduled(null), { now })
    const ring = screen.getByRole('status').closest('[data-urgency]')
    expect(ring).toHaveAttribute('data-urgency', urgency)
    expect(ring?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('lays out today, the planned reminder, the closure and the purge of a scheduled closure', () => {
    renderPanel(scheduled(null))
    expect(timelineTexts()).toEqual([
      `Aujourd'hui, ${formatDate(NOW)}`,
      `Rappel J-2 prévu le ${formatDate(CLOSE_AT - 2 * DAY_MS)}`,
      `Fermeture du compte le ${formatDate(CLOSE_AT)}`,
      `Purge définitive des données le ${formatDate(CLOSE_AT + 30 * DAY_MS)}`,
    ])
  })

  it('shows the sent reminder date and extended retention', () => {
    renderPanel(scheduled(NOW + DAY_MS, 'extended'))
    expect(screen.getByText(`Rappel envoyé le ${formatDate(NOW + DAY_MS)}`)).toBeInTheDocument()
    expect(screen.getByText('Longue : 1 an')).toBeInTheDocument()
  })

  it('hides the countdown when null and the cancel button without rights', () => {
    renderPanel(scheduled(null), { canManage: false, countdown: null })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Annuler la fermeture' })).not.toBeInTheDocument()
  })

  it('renders nothing for a scheduled account without closure plan', () => {
    const { container } = renderPanel(makeAccount({ status: 'closure_scheduled' }), { countdown: null })
    expect(container).toBeEmptyDOMElement()
  })

  it('shows closing and purge dates for a closed account, also on the timeline', () => {
    const closedAt = NOW - 3 * DAY_MS
    const purgeAt = closedAt + 30 * DAY_MS
    renderPanel(makeAccount({ status: 'closed', closedAt, purgeAt }))
    expect(screen.getByText(formatDate(closedAt))).toBeInTheDocument()
    expect(screen.getByText(formatDate(purgeAt))).toBeInTheDocument()
    expect(timelineTexts()).toEqual([
      `Fermé le ${formatDate(closedAt)}`,
      `Aujourd'hui, ${formatDate(NOW)}`,
      `Données supprimées le ${formatDate(purgeAt)}`,
    ])
  })

  it('renders nothing for a closed account without dates', () => {
    const { container } = renderPanel(makeAccount({ status: 'closed' }), { countdown: null })
    expect(container).toBeEmptyDOMElement()
  })

  it('resets the form when another account is displayed', async () => {
    const user = userEvent.setup()
    const props = rerenderProps()
    const { rerender } = render(<ClosurePanel account={active} {...props} />)
    const input = screen.getByLabelText('Date de fermeture')
    fireEvent.change(input, { target: { value: '2026-12-20' } })
    await user.click(screen.getByRole('radio', { name: 'Longue : 1 an' }))
    fireEvent.change(input, { target: { value: '' } })
    await user.click(screen.getByRole('button', { name: 'Programmer la fermeture' }))
    expect(screen.getByRole('alert')).toBeInTheDocument()

    rerender(<ClosurePanel account={makeAccount({ id: 'account-2', status: 'active' })} {...props} />)

    expect(screen.getByLabelText('Date de fermeture')).toHaveValue('')
    expect(screen.getByRole('radio', { name: 'Standard : 30 jours' })).toBeChecked()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('focuses the new heading only after an action made in this panel', async () => {
    const user = userEvent.setup()
    const props = rerenderProps()
    const { rerender } = render(<ClosurePanel account={active} {...props} />)
    expect(document.body).toHaveFocus()

    fireEvent.change(screen.getByLabelText('Date de fermeture'), { target: { value: '2026-12-20' } })
    await user.click(screen.getByRole('button', { name: 'Programmer la fermeture' }))
    rerender(<ClosurePanel account={scheduled(null)} {...props} />)
    expect(screen.getByRole('heading', { name: 'Fermeture programmée' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Annuler la fermeture' }))
    rerender(<ClosurePanel account={active} {...props} />)
    expect(screen.getByRole('heading', { name: 'Départ maîtrisé' })).toHaveFocus()
  })

  it('does not steal focus when the status changes from elsewhere or the account changes', () => {
    const props = rerenderProps()
    const { rerender } = render(<ClosurePanel account={active} {...props} />)

    rerender(<ClosurePanel account={scheduled(null)} {...props} />)
    expect(document.body).toHaveFocus()

    rerender(<ClosurePanel account={makeAccount({ status: 'closed', closedAt: NOW, purgeAt: NOW + DAY_MS })} {...props} />)
    expect(document.body).toHaveFocus()

    rerender(<ClosurePanel account={makeAccount({ id: 'account-3', status: 'closure_scheduled', closure: scheduled(null).closure })} {...props} />)
    expect(document.body).toHaveFocus()
  })
})
