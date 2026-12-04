import { createRef } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DemoReset } from './DemoReset.tsx'

const CONFIRM = 'Confirmer la réinitialisation'

function setup(outcome = true) {
  const onReset = vi.fn<() => Promise<boolean>>(() => Promise.resolve(outcome))
  const titleRef = createRef<HTMLHeadingElement>()
  render(
    <>
      <h2 ref={titleRef} tabIndex={-1}>
        Horloge de démonstration
      </h2>
      <DemoReset onReset={onReset} titleRef={titleRef} />
    </>,
  )
  const user = userEvent.setup()
  const trigger = screen.getByRole('button', { name: 'Réinitialiser la démo' })
  const open = () => user.click(trigger)
  return { onReset, user, trigger, open, title: screen.getByRole('heading') }
}

describe('DemoReset', () => {
  it('asks for a confirmation in an alert, focused and described, before resetting anything', async () => {
    const { onReset, trigger, open } = setup()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    await open()

    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('alert')).toHaveTextContent(/créés pendant la démo seront effacés/)
    const confirm = screen.getByRole('button', { name: CONFIRM })
    expect(confirm).toHaveFocus()
    expect(confirm).toHaveAccessibleDescription(/l’horloge reviendra au présent/)
    expect(onReset).not.toHaveBeenCalled()
  })

  it('resets from the keyboard alone, closes the alert and gives the focus back to the title', async () => {
    const { onReset, user, title } = setup()

    await user.tab()
    await user.keyboard('{Enter}')
    await user.keyboard('{Enter}')

    expect(onReset).toHaveBeenCalledOnce()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(title).toHaveFocus()
  })

  it('keeps the confirmation open and focused when the reset fails', async () => {
    const { onReset, user, open } = setup(false)

    await open()
    await user.click(screen.getByRole('button', { name: CONFIRM }))

    expect(onReset).toHaveBeenCalledOnce()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: CONFIRM })).toHaveFocus()
  })

  it('cancels without resetting and gives the focus back to the trigger', async () => {
    const { onReset, user, trigger, open } = setup()

    await open()
    await user.click(screen.getByRole('button', { name: 'Annuler' }))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(onReset).not.toHaveBeenCalled()
  })
})
