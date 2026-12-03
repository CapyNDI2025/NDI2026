import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createInitialMissionState } from '../defaults.ts'
import { CockpitHeader } from './CockpitHeader.tsx'

describe('CockpitHeader', () => {
  it('shows progress bar and toggles weather, gps and hq detail drawers', async () => {
    const user = userEvent.setup()
    const state = createInitialMissionState('2026-12-03T12:00:00.000Z')
    render(<CockpitHeader state={state} />)

    const bar = screen.getByRole('progressbar', { name: 'Progression de la séquence du jour' })
    expect(bar).toHaveAttribute('value', '1')

    await user.click(screen.getByRole('button', { name: /Météo 43°C/i }))
    expect(screen.getByText(/Sol \+67 °C/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /GPS 045° NE/i }))
    expect(screen.getByText(/24\.75°S, 15\.28°E/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /QG · OK/i }))
    const hqLink = screen.getByRole('link', { name: /Ouvrir vue QG/i })
    expect(hqLink).toHaveAttribute('rel', 'noopener noreferrer')

    await user.click(screen.getByRole('button', { name: /QG · OK/i }))
    expect(screen.queryByRole('region', { name: 'Détail QG Star Command' })).not.toBeInTheDocument()
  })

  it('reflects critical weather and vigilance states', () => {
    const base = createInitialMissionState('2026-12-03T12:00:00.000Z')
    render(
      <CockpitHeader
        state={{
          ...base,
          vigilance: 'critical',
          weather: { ...base.weather, risk: 'critical' },
        }}
      />,
    )
    expect(screen.getByRole('button', { name: /QG · CRITIQUE/i })).toBeInTheDocument()
  })
})
