import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { HealthSnapshot } from '../types.ts'
import { HealthCheckCard } from './HealthCheckCard.tsx'

describe('HealthCheckCard', () => {
  it('updates fatigue, hydration and heart rate in one tap', async () => {
    const user = userEvent.setup()
    const onUpdateHealth = vi.fn<(patch: Partial<HealthSnapshot>) => void>()

    render(
      <HealthCheckCard
        health={{ fatigue: 'fresh', hydration: 'good', heartRateBpm: 74, confirmed: false }}
        onUpdateHealth={onUpdateHealth}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Fatigué' }))
    expect(onUpdateHealth).toHaveBeenCalledWith({ fatigue: 'tired' })

    await user.click(screen.getByRole('button', { name: 'Basse' }))
    expect(onUpdateHealth).toHaveBeenCalledWith({ hydration: 'low' })

    await user.click(screen.getByRole('button', { name: '126 bpm' }))
    expect(onUpdateHealth).toHaveBeenCalledWith({ heartRateBpm: 126 })
  })
})
