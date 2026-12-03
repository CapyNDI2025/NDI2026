import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createInitialMissionState } from '../defaults.ts'
import type { ConnectedDevice } from '../types.ts'
import { PackCheckCard } from './PackCheckCard.tsx'

describe('PackCheckCard', () => {
  it('renders connected devices, restores low battery, and toggles physical items', async () => {
    const user = userEvent.setup()
    const base = createInitialMissionState('2026-12-03T12:00:00.000Z')
    const onTogglePhysical = vi.fn<(id: string) => void>()
    const onRestoreDevice = vi.fn<(id: ConnectedDevice['id']) => void>()

    const devices = base.connectedDevices.map((d) =>
      d.id === 'radio' ? { ...d, batteryPct: 12, status: 'anomaly' as const } : d,
    )

    render(
      <PackCheckCard
        requirements={base.requirements}
        connectedDevices={devices}
        physicalItems={base.physicalItems}
        onTogglePhysical={onTogglePhysical}
        onRestoreDevice={onRestoreDevice}
      />,
    )

    await user.click(screen.getByRole('button', { name: /Batterie secours/i }))
    expect(onRestoreDevice).toHaveBeenCalledWith('radio')

    await user.click(screen.getByRole('button', { name: /Réserve d’eau/i }))
    expect(onTogglePhysical).toHaveBeenCalledWith('water')
  })
})
