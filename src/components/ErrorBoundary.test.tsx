import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ErrorBoundary } from './ErrorBoundary.tsx'

interface BombProps {
  readonly shouldThrow: boolean
}

function Bomb({ shouldThrow }: BombProps) {
  if (shouldThrow) {
    throw new Error('Explosion simulée')
  }
  return <p>Module opérationnel</p>
}

describe('ErrorBoundary', () => {
  it('renders children when no error occurs', () => {
    render(
      <ErrorBoundary label="Module Sain">
        <Bomb shouldThrow={false} />
      </ErrorBoundary>,
    )

    expect(screen.getByText('Module opérationnel')).toBeInTheDocument()
  })

  it('displays a generic error card without label and logs the error', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    render(
      <ErrorBoundary>
        <Bomb shouldThrow />
      </ErrorBoundary>,
    )

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('Une erreur est survenue')).toBeInTheDocument()
    expect(screen.getByText('Explosion simulée')).toBeInTheDocument()
    expect(consoleSpy).toHaveBeenCalledWith(
      '[ErrorBoundary]',
      expect.any(Error),
      expect.objectContaining({ componentStack: expect.any(String) }),
    )
  })

  it('displays the feature label when provided and recovers on retry', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const user = userEvent.setup()

    const { rerender } = render(
      <ErrorBoundary label="Module TPS">
        <Bomb shouldThrow />
      </ErrorBoundary>,
    )

    expect(screen.getByText('Erreur dans Module TPS')).toBeInTheDocument()
    expect(consoleSpy).toHaveBeenCalledWith('[ErrorBoundary: Module TPS]', expect.any(Error), expect.anything())

    rerender(
      <ErrorBoundary label="Module TPS">
        <Bomb shouldThrow={false} />
      </ErrorBoundary>,
    )

    await user.click(screen.getByRole('button', { name: 'Réessayer' }))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('Module opérationnel')).toBeInTheDocument()
  })
})
