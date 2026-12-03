import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FeedbackDrawer } from './FeedbackDrawer.tsx'

describe('FeedbackDrawer', () => {
  it('renders green drawer and triggers onContinue', async () => {
    const user = userEvent.setup()
    const onContinue = vi.fn<() => void>()
    render(
      <FeedbackDrawer
        feedback={{ tone: 'success', title: 'Étape validée', detail: 'Protocole conforme.' }}
        onContinue={onContinue}
        onDismissError={vi.fn<() => void>()}
      />,
    )

    expect(screen.getByRole('status')).toHaveTextContent('Étape validée')
    await user.click(screen.getByRole('button', { name: 'CONTINUER' }))
    expect(onContinue).toHaveBeenCalledTimes(1)
  })

  it('renders red blocking drawer and triggers onDismissError', async () => {
    const user = userEvent.setup()
    const onDismissError = vi.fn<() => void>()
    render(
      <FeedbackDrawer
        feedback={{ tone: 'danger', title: 'Anomalie bloquante', detail: 'Panneau sale.' }}
        onContinue={vi.fn<() => void>()}
        onDismissError={onDismissError}
      />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Anomalie bloquante')
    await user.click(screen.getByRole('button', { name: 'CORRIGER MAINTENANT' }))
    expect(onDismissError).toHaveBeenCalledTimes(1)
  })
})
