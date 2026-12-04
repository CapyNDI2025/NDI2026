import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { makeAccount } from '../../../test/lifecycle-fixtures.ts'
import { confirmWithReason } from '../../../test/lifecycle-actions.ts'
import type { Account, LifecycleEvent, LifecycleEventType } from '../types.ts'
import { AdminActions } from './AdminActions.tsx'

const account = makeAccount()

/** `onAction` qui aboutit, sauf réglage contraire dans le test. */
const succeeding = () => vi.fn<(event: LifecycleEvent) => Promise<boolean>>(() => Promise.resolve(true))

/** Les actions sous le titre de la fiche, qui reçoit le focus après chaque action. */
function sheet(target: Account, available: readonly LifecycleEventType[], onAction: (event: LifecycleEvent) => Promise<boolean>) {
  const title = createRef<HTMLHeadingElement>()
  return (
    <>
      <h2 ref={title} tabIndex={-1}>
        Fiche
      </h2>
      <AdminActions account={target} available={available} focusAfterAction={title} onAction={onAction} />
    </>
  )
}

function setup(available: readonly LifecycleEventType[]) {
  const onAction = succeeding()
  const view = render(sheet(account, available, onAction))
  return { onAction, user: userEvent.setup(), ...view }
}

describe('AdminActions', () => {
  it('shows only the available review actions with their labels', () => {
    setup(['start_review', 'approve', 'schedule_closure', 'close'])

    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Prendre en charge', 'Valider'])
  })

  it('renders neither the section nor its title when nothing is available', () => {
    setup(['schedule_closure', 'close'])

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Actions de revue' })).not.toBeInTheDocument()
  })

  it('emits the exact event for actions without reason', async () => {
    const { onAction, user } = setup(['start_review', 'resume', 'approve'])

    await user.click(screen.getByRole('button', { name: 'Prendre en charge' }))
    await user.click(screen.getByRole('button', { name: 'Reprendre' }))
    await user.click(screen.getByRole('button', { name: 'Valider' }))

    expect(onAction.mock.calls).toEqual([[{ type: 'start_review' }], [{ type: 'resume' }], [{ type: 'approve' }]])
    expect(screen.getByRole('heading', { name: 'Fiche' })).toHaveFocus()
  })

  it('confirms a trimmed reason for pause and reject', async () => {
    const { onAction, user } = setup(['pause', 'reject'])

    await user.click(screen.getByRole('button', { name: 'Mettre en pause' }))
    expect(screen.getByLabelText('Motif de la mise en pause')).toHaveFocus()
    await user.type(screen.getByLabelText('Motif de la mise en pause'), '  Dossier incomplet ')
    await user.click(screen.getByRole('button', { name: 'Confirmer' }))
    expect(screen.getByRole('heading', { name: 'Fiche' })).toHaveFocus()
    expect(screen.queryByLabelText('Motif de la mise en pause')).not.toBeInTheDocument()

    await confirmWithReason(user, 'Refuser', 'Motif du refus', 'Hors périmètre')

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

  it('keeps the form open with the typed reason when the action fails', async () => {
    const { onAction, user } = setup(['reject'])
    onAction.mockResolvedValueOnce(false)

    await confirmWithReason(user, 'Refuser', 'Motif du refus', 'Hors périmètre')

    expect(onAction).toHaveBeenCalledExactlyOnceWith({ type: 'reject', reason: 'Hors périmètre' })
    expect(screen.getByLabelText('Motif du refus')).toHaveValue('Hors périmètre')
  })

  it('drops an open form when another account is selected', async () => {
    const { onAction, rerender, user } = setup(['pause'])

    await user.click(screen.getByRole('button', { name: 'Mettre en pause' }))
    rerender(sheet(makeAccount({ id: 'account-2' }), ['pause'], onAction))

    expect(screen.queryByLabelText('Motif de la mise en pause')).not.toBeInTheDocument()
  })
})
