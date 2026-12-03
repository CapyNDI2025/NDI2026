import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createInitialMissionState } from '../defaults.ts'
import { GoNoGoCard } from './GoNoGoCard.tsx'

describe('GoNoGoCard', () => {
  it('shows NO-GO reasons when pack is incomplete and GO when all criteria pass', () => {
    const base = createInitialMissionState('2026-12-03T12:00:00.000Z')
    const { rerender } = render(<GoNoGoCard state={base} />)

    expect(screen.getByText(/NO-GO — REPORTER LE DÉPART/)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('paquetage physique')

    const ready = {
      ...base,
      physicalItems: base.physicalItems.map((i) => ({ ...i, checked: true })),
    }
    rerender(<GoNoGoCard state={ready} />)
    expect(screen.getByText(/GO — DÉPART AUTORISÉ/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
