import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WatchTwinView } from './WatchTwinView.tsx'

describe('WatchTwinView', () => {
  beforeEach(() => window.localStorage.clear())
  afterEach(() => window.localStorage.clear())

  it('displays watch identity, live gauges, simulates breach scenarios and returns to /', async () => {
    const user = userEvent.setup()
    const onNavigate = vi.fn<(path: string) => void>()

    render(<WatchTwinView onNavigate={onNavigate} />)

    expect(screen.getByRole('heading', { level: 1, name: 'NamibPulse X1' })).toBeInTheDocument()
    expect(screen.getByText('74 BPM')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Soif < 30 %' }))
    await user.click(screen.getByRole('button', { name: 'SIMULER UN DÉPASSEMENT' }))
    expect(screen.getByText('Eau : 22 %')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retour au voyage' }))
    expect(onNavigate).toHaveBeenCalledWith('/')
  })
})
