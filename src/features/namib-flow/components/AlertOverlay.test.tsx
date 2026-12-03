import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createInitialMissionState } from '../defaults.ts'
import { buildAlert } from '../logic.ts'
import { AlertOverlay } from './AlertOverlay.tsx'

describe('AlertOverlay', () => {
  it('renders nothing when no alert or dead man switch is active', () => {
    const base = createInitialMissionState('2026-12-03T12:00:00.000Z')
    const { container } = render(
      <AlertOverlay
        activeAlert={null}
        deadMan={base.deadMan}
        gps={base.gps}
        onConfirmAlive={vi.fn<() => void>()}
        onAcknowledgeAlert={vi.fn<() => void>()}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('renders blocking critical alert and acknowledges on button click', async () => {
    const user = userEvent.setup()
    const base = createInitialMissionState('2026-12-03T12:00:00.000Z')
    const onAcknowledgeAlert = vi.fn<() => void>()
    const snake = buildAlert('snake', '2026-12-03T12:00:00.000Z')

    render(
      <AlertOverlay
        activeAlert={snake}
        deadMan={base.deadMan}
        gps={base.gps}
        onConfirmAlive={vi.fn<() => void>()}
        onAcknowledgeAlert={onAcknowledgeAlert}
      />,
    )

    expect(screen.getByRole('alertdialog')).toHaveTextContent('vipère'.replace('v', 'V'))
    await user.click(screen.getByRole('button', { name: 'CONFIRMER MISE EN SÉCURITÉ' }))
    expect(onAcknowledgeAlert).toHaveBeenCalledTimes(1)
  })

  it('renders Dead Man Switch countdown and SOS dispatch with slide confirm', () => {
    const base = createInitialMissionState('2026-12-03T12:00:00.000Z')
    const onConfirmAlive = vi.fn<() => void>()

    render(
      <AlertOverlay
        activeAlert={null}
        deadMan={{ active: true, secondsRemaining: 0, sosDispatched: true, triggeredReason: 'Test' }}
        gps={base.gps}
        onConfirmAlive={onConfirmAlive}
        onAcknowledgeAlert={vi.fn<() => void>()}
      />,
    )

    expect(screen.getByText(/Alerte critique transmise à Star Command/)).toBeInTheDocument()
    const slider = screen.getByRole('slider', { name: 'Tout va bien ? Glissez pour confirmer' })
    fireEvent.change(slider, { target: { value: '95' } })
    expect(onConfirmAlive).toHaveBeenCalledTimes(1)
  })
})
