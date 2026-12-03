import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ExpeditionProfileId } from '../types.ts'
import { ExpeditionSelectCard } from './ExpeditionSelectCard.tsx'

describe('ExpeditionSelectCard', () => {
  it('allows switching expedition profile and shows computed quantities', async () => {
    const user = userEvent.setup()
    const onSelectProfile = vi.fn<(id: ExpeditionProfileId) => void>()

    render(
      <ExpeditionSelectCard
        selectedProfile="recon-3h"
        requirements={{ waterLiters: 3, foodRations: 1, energyWh: 150 }}
        airTempC={43}
        onSelectProfile={onSelectProfile}
      />,
    )

    expect(screen.getByText(/Eau : 3 L/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Raid 4 jours avec QrX16/i }))
    expect(onSelectProfile).toHaveBeenCalledWith('raid-4d')
  })
})
