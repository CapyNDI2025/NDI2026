import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createInitialPulseState } from '../defaults.ts'
import { RaidVictory } from './RaidVictory.tsx'

const base = createInitialPulseState('2026-12-03T12:00:00.000Z')

describe('RaidVictory', () => {
  it('celebrates the arrival and lists the day in four numbers', () => {
    render(<RaidVictory state={{ ...base, stats: { distanceKm: 9, peakBpm: 145, waterConsumedMl: 500 } }} />)

    expect(screen.getByRole('region', { name: 'Hélisurface atteinte !' })).toBeInTheDocument()
    expect(screen.getByText('Raid du jour 47 bouclé. Le bilan part au QG.')).toBeInTheDocument()
    expect(screen.getByText('Distance').nextElementSibling).toHaveTextContent('9 km')
    expect(screen.getByText('Pic maîtrisé').nextElementSibling).toHaveTextContent('145 BPM')
  })

  it('bursts ten decorative sparks hidden from screen readers', () => {
    const { container } = render(<RaidVictory state={base} />)
    const burst = container.querySelectorAll('[data-accent][aria-hidden="true"]')
    expect(burst).toHaveLength(10)
    expect(burst[1]?.getAttribute('style')).toContain('--angle: 36deg')
  })
})
