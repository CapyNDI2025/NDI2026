import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makeAccount } from '../../../test/lifecycle-fixtures.ts'
import type { LifecycleEvent, LifecycleEventType } from '../types.ts'
import { AdminActions } from './AdminActions.tsx'

const account = makeAccount()

function setup(available: readonly LifecycleEventType[]) {
  const onAction = vi.fn<(event: LifecycleEvent) => void>()
  const view = render(<AdminActions account={account} available={available} onAction={onAction} />)
  return { onAction, user: userEvent.setup(), ...view }
}

describe('AdminActions', () => {
  it('shows only the available review actions with their labels', () => {
    setup(['start_review', 'approve', 'schedule_closure', 'close'])

    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Prendre en charge', 'Valider'])
  })

  it('renders nothing actionable when nothing is available', () => {
    setup([])

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('emits the exact event for actions without reason', async () => {
    const { onAction, user } = setup(['start_review', 'resume', 'approve'])

    await user.click(screen.getByRole('button', { name: 'Prendre en charge' }))
    await user.click(screen.getByRole('button', { name: 'Reprendre' }))
    await user.click(screen.getByRole('button', { name: 'Valider' }))

    expect(onAction.mock.calls).toEqual([[{ type: 'start_review' }], [{ type: 'resume' }], [{ type: 'approve' }]])
  })

  it('opens a focused reason form and blocks an empty or blank reason', async () => {
    const { onAction, user } = setup(['pause'])

    await user.click(screen.getByRole('button', { name: 'Mettre en pause' }))

    const field = screen.getByLabelText('Motif de la mise en pause')
    expect(field).toHaveFocus()
    const confirm = screen.getByRole('button', { name: 'Confirmer' })
    expect(confirm).toBeDisabled()
    await user.type(field, '   ')
    expect(confirm).toBeDisabled()
    fireEvent.submit(field)
    expect(onAction).not.toHaveBeenCalled()
  })

  it('confirms a trimmed reason for pause and reject', async () => {
    const { onAction, user } = setup(['pause', 'reject'])

    await user.click(screen.getByRole('button', { name: 'Mettre en pause' }))
    await user.type(screen.getByLabelText('Motif de la mise en pause'), '  Dossier incomplet ')
    await user.click(screen.getByRole('button', { name: 'Confirmer' }))
    expect(screen.queryByLabelText('Motif de la mise en pause')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Refuser' }))
    await user.type(screen.getByLabelText('Motif du refus'), 'Hors périmètre')
    await user.click(screen.getByRole('button', { name: 'Confirmer' }))

    expect(onAction.mock.calls).toEqual([
      [{ type: 'pause', reason: 'Dossier incomplet' }],
      [{ type: 'reject', reason: 'Hors périmètre' }],
    ])
  })

  it('closes the form with Escape and gives focus back to the trigger', async () => {
    const { onAction, user } = setup(['reject'])
    const trigger = screen.getByRole('button', { name: 'Refuser' })

    await user.click(trigger)
    await user.keyboard('{Escape}')

    expect(screen.queryByLabelText('Motif du refus')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    expect(onAction).not.toHaveBeenCalled()
  })

  it('closes the form with Annuler and gives focus back to the trigger', async () => {
    const { user } = setup(['pause'])
    const trigger = screen.getByRole('button', { name: 'Mettre en pause' })

    await user.click(trigger)
    await user.click(screen.getByRole('button', { name: 'Annuler' }))

    expect(screen.queryByLabelText('Motif de la mise en pause')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('drops an open form when another account is selected', async () => {
    const onAction = vi.fn<(event: LifecycleEvent) => void>()
    const user = userEvent.setup()
    const { rerender } = render(<AdminActions account={account} available={['pause']} onAction={onAction} />)

    await user.click(screen.getByRole('button', { name: 'Mettre en pause' }))
    rerender(<AdminActions account={makeAccount({ id: 'account-2' })} available={['pause']} onAction={onAction} />)

    expect(screen.queryByLabelText('Motif de la mise en pause')).not.toBeInTheDocument()
  })
})
