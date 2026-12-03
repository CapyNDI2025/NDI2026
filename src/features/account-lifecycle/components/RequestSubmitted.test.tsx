import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RequestSubmitted } from './RequestSubmitted.tsx'

const FULL_NAME = 'Léa Martin'
const ACCOUNT_ID = 'account-1'

function renderSubmitted(onTrack = vi.fn<() => void>()) {
  render(<RequestSubmitted fullName={FULL_NAME} accountId={ACCOUNT_ID} onTrack={onTrack} />)
  return { onTrack }
}

describe('RequestSubmitted', () => {
  it('greets the member with the first name only', () => {
    renderSubmitted()

    expect(screen.getByRole('heading', { name: 'Demande envoyée, Léa !' })).toBeInTheDocument()
  })

  it('explains the review and the real-time follow-up', () => {
    renderSubmitted()

    expect(screen.getByText(/le QG va examiner votre demande/i)).toBeInTheDocument()
    expect(screen.getByText(/en temps réel/i)).toBeInTheDocument()
    expect(screen.getByText(/notifications/i)).toBeInTheDocument()
  })

  it('shows the tracking identifier in a monospace code element', () => {
    renderSubmitted()

    const id = screen.getByText(ACCOUNT_ID)
    expect(id.tagName).toBe('CODE')
  })

  it('moves focus to the heading on mount', () => {
    renderSubmitted()

    expect(screen.getByRole('heading', { name: /Demande envoyée/ })).toHaveFocus()
  })

  it('calls onTrack when the primary button is clicked', async () => {
    const user = userEvent.setup()
    const { onTrack } = renderSubmitted()

    await user.click(screen.getByRole('button', { name: 'Suivre ma demande' }))

    expect(onTrack).toHaveBeenCalledTimes(1)
  })
})
