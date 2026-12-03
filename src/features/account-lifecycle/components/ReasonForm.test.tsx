import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ReasonForm } from './ReasonForm.tsx'

function setup() {
  const onConfirm = vi.fn<(reason: string) => void>()
  const onCancel = vi.fn<() => void>()
  render(<ReasonForm title="Motif du refus" onConfirm={onConfirm} onCancel={onCancel} />)
  return { onConfirm, onCancel, user: userEvent.setup(), field: screen.getByLabelText('Motif du refus') }
}

describe('ReasonForm', () => {
  it('focuses the labelled field and blocks an empty or blank reason', async () => {
    const { onConfirm, user, field } = setup()

    expect(field).toHaveFocus()
    const confirm = screen.getByRole('button', { name: 'Confirmer' })
    expect(confirm).toBeDisabled()
    await user.type(field, '   ')
    expect(confirm).toBeDisabled()
    fireEvent.submit(field)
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
