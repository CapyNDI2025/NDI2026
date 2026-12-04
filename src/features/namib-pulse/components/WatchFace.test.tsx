import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { WatchTelemetry } from '../types.ts'
import { WatchFace } from './WatchFace.tsx'

const CALM: WatchTelemetry = { bpm: 74, hydrationPct: 77.6, energyPct: 82, ambientTempC: 43, vigilancePct: 97 }

function rings(container: HTMLElement): readonly SVGCircleElement[] {
  return [...container.querySelectorAll<SVGCircleElement>('circle[data-kind]')]
}

describe('WatchFace', () => {
  it('reads the whole face as one image for screen readers', () => {
    render(<WatchFace watch={CALM} heading="045° NE" />)
    expect(screen.getByRole('img', { name: 'Pouls 74 BPM, eau 78 %, énergie 82 %, 43 °C' })).toBeInTheDocument()
  })

  it('fills the water and energy rings from the sensors', () => {
    const { container } = render(<WatchFace watch={CALM} heading="045° NE" />)
    const [water, energy] = rings(container)
    expect(water).toHaveAttribute('stroke-dasharray', '78 100')
    expect(water).toHaveAttribute('data-tone', 'ok')
    expect(energy).toHaveAttribute('stroke-dasharray', '82 100')
  })

  it('turns the rings and the pulse red past the alert thresholds', () => {
    const { container } = render(
      <WatchFace watch={{ ...CALM, bpm: 144, hydrationPct: 22, energyPct: 19 }} heading="045° NE" />,
    )
    expect(rings(container).map((ring) => ring.dataset.tone)).toEqual(['danger', 'danger'])
    expect(container.querySelector('span[data-tone="danger"]')?.textContent).toContain('144')
  })
})
