import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createInitialMissionState } from '../defaults.ts'
import { CampMaintenanceCard } from './CampMaintenanceCard.tsx'

describe('CampMaintenanceCard', () => {
  it('displays ok and anomaly camp systems and resolves anomaly on action click', async () => {
    const user = userEvent.setup()
    const onResolveSystem = vi.fn<(id: string) => void>()
    const { campSystems } = createInitialMissionState('2026-12-03T12:00:00.000Z')

    render(<CampMaintenanceCard systems={campSystems} onResolveSystem={onResolveSystem} />)

    expect(screen.getByText('Panneaux solaires')).toBeInTheDocument()
    expect(screen.getAllByText('OK')).toHaveLength(3)

    await user.click(screen.getByRole('button', { name: /Lancer dépoussiérage/i }))
    expect(onResolveSystem).toHaveBeenCalledWith('solar')
  })
})
