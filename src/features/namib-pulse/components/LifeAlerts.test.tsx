import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createInitialPulseState } from '../defaults.ts'
import { triggerBreach, triggerEnvHazard } from '../simulation.ts'
import type { NamibPulseState } from '../types.ts'
import { LifeAlerts } from './LifeAlerts.tsx'

const NOW = '2026-12-03T12:00:00.000Z'

function renderAlerts(state: NamibPulseState) {
  const onConfirmAlive = vi.fn<() => void>()
  const onAckHazard = vi.fn<() => void>()
  render(<LifeAlerts state={state} onConfirmAlive={onConfirmAlive} onAckHazard={onAckHazard} />)
  return { onConfirmAlive, onAckHazard }
}

describe('LifeAlerts', () => {
  it('renders nothing while no vital alert is active', () => {
    renderAlerts(createInitialPulseState(NOW))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('asks the explorer to slide when immobility is detected', () => {
    const state = triggerBreach(createInitialPulseState(NOW), 'immobility', NOW)
    const { onConfirmAlive } = renderAlerts(state)

    expect(screen.getByRole('alertdialog', { name: 'Télé-assistance vie' })).toHaveTextContent('15 s')
    expect(screen.queryByText(/SOS transmis/)).not.toBeInTheDocument()

    fireEvent.change(screen.getByRole('slider', { name: 'Tout va bien ? Glissez pour confirmer' }), { target: { value: '95' } })
    expect(onConfirmAlive).toHaveBeenCalledTimes(1)
  })

  it('shows the dispatched SOS with GPS coordinates', () => {
    const immobile = triggerBreach(createInitialPulseState(NOW), 'immobility', NOW)
    renderAlerts({ ...immobile, deadMan: { active: true, secondsRemaining: 0, sosDispatched: true } })
    expect(screen.getByText(`SOS transmis au QG (${immobile.gpsCoords})`)).toBeInTheDocument()
  })

  it('asks to acknowledge an environmental hazard', async () => {
    const user = userEvent.setup()
    const { onAckHazard } = renderAlerts(triggerEnvHazard(createInitialPulseState(NOW), 'storm', NOW))

    expect(screen.getByRole('alertdialog', { name: 'Orage imminent (68 km/h)' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'CONFIRMER MISE EN SÉCURITÉ' }))
    expect(onAckHazard).toHaveBeenCalledTimes(1)
  })
})
