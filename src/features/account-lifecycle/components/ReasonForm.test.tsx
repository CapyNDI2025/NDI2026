import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ReasonForm } from './ReasonForm.tsx'

function setup() {
  const onConfirm = vi.fn<(reason: string) => void>()
  const onCancel = vi.fn<() => void>()
  const view = render(<ReasonForm title="Motif du refus" onConfirm={onConfirm} onCancel={onCancel} />)
  const setBusy = (busy: boolean) =>
    view.rerender(<ReasonForm title="Motif du refus" busy={busy} onConfirm={onConfirm} onCancel={onCancel} />)
  return { onConfirm, onCancel, setBusy, user: userEvent.setup(), field: screen.getByLabelText('Motif du refus') }
}

describe('ReasonForm', () => {
  it('focuses the labelled field and flags it as required', () => {
    const { field } = setup()

    expect(field).toHaveFocus()
    expect(field).toHaveAttribute('aria-required', 'true')
    expect(field).not.toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('(obligatoire)')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Confirmer' })).toBeEnabled()
  })

  it('disables Confirmer while sending, then gives the focus back to the kept reason after a failure', async () => {
    const { setBusy, user, field } = setup()

    await user.type(field, 'Dossier incomplet')
    await user.click(screen.getByRole('button', { name: 'Confirmer' }))
    setBusy(true)
    expect(screen.getByRole('button', { name: 'Confirmer' })).toBeDisabled()

    setBusy(false)
    expect(field).toHaveFocus()
    expect(field).toHaveValue('Dossier incomplet')
  })

  it('leaves the focus alone when another action ends', async () => {
    const { setBusy, user } = setup()

    await user.click(screen.getByRole('button', { name: 'Annuler' }))
    setBusy(true)
    setBusy(false)
    expect(screen.getByRole('button', { name: 'Annuler' })).toHaveFocus()
  })

  it('explains an empty or blank reason, links the error and refocuses the field', async () => {
    const { onConfirm, user, field } = setup()

    await user.tab()
    await user.tab()
    await user.click(screen.getByRole('button', { name: 'Confirmer' }))
    expect(onConfirm).not.toHaveBeenCalled()
    expect(field).toHaveFocus()
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription('Indiquez un motif avant de confirmer.')

    await user.type(field, '   ')
    expect(field).not.toHaveAttribute('aria-invalid', 'true')
    fireEvent.submit(field)
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('confirms the trimmed reason', async () => {
    const { onConfirm, user, field } = setup()

    await user.type(field, '  Hors périmètre ')
    await user.click(screen.getByRole('button', { name: 'Confirmer' }))

    expect(onConfirm).toHaveBeenCalledExactlyOnceWith('Hors périmètre')
  })

  it('cancels with Escape from the field and from the buttons', async () => {
    const { onCancel, user, field } = setup()

    await user.type(field, 'x{Escape}')
    await user.tab()
    await user.keyboard('{Escape}')
    await user.tab()
    await user.keyboard('{Escape}')

    expect(onCancel).toHaveBeenCalledTimes(3)
  })

  it('cancels with the Annuler button', async () => {
    const { onCancel, user } = setup()

    await user.click(screen.getByRole('button', { name: 'Annuler' }))

    expect(onCancel).toHaveBeenCalledOnce()
  })
})
