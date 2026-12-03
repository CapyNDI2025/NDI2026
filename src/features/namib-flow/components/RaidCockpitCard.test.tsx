import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createInitialMissionState } from '../defaults.ts'
import type { EvacuationDestination } from '../types.ts'
import { RaidCockpitCard } from './RaidCockpitCard.tsx'

describe('RaidCockpitCard', () => {
  it('shows navigation telemetry, simulates raid step and triggers slide evacuation', async () => {
    const user = userEvent.setup()
    const base = createInitialMissionState('2026-12-03T12:00:00.000Z')
    const onAdvanceRaid = vi.fn<() => void>()
    const onTriggerEvacuation = vi.fn<(dest: EvacuationDestination) => void>()

    const { rerender } = render(
      <RaidCockpitCard
        state={{ ...base, currentCard: 'raid-cockpit', raidProgressPct: 20 }}
        onAdvanceRaid={onAdvanceRaid}
        onTriggerEvacuation={onTriggerEvacuation}
      />,
    )

    await user.click(screen.getByRole('button', { name: /SIMULER PROGRESSION/i }))
    expect(onAdvanceRaid).toHaveBeenCalledTimes(1)

    const campSlider = screen.getByRole('slider', { name: 'Urgence : glisser pour rappel QrX16 (Camp)' })
    fireEvent.change(campSlider, { target: { value: '90' } })
    expect(onTriggerEvacuation).toHaveBeenCalledWith('camp')

    const heliSlider = screen.getByRole('slider', { name: 'Urgence : glisser pour évacuation Hélisurface' })
    fireEvent.change(heliSlider, { target: { value: '90' } })
    expect(onTriggerEvacuation).toHaveBeenCalledWith('helipad')

    rerender(
      <RaidCockpitCard
        state={{
          ...base,
          currentCard: 'raid-cockpit',
          evacuation: { active: true, destination: 'helipad', dispatchedAt: '2026-12-03T12:05:00.000Z' },
        }}
        onAdvanceRaid={onAdvanceRaid}
        onTriggerEvacuation={onTriggerEvacuation}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('l’Hélisurface')
  })
})
