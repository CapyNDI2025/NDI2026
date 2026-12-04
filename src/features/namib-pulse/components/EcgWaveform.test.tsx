import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EcgWaveform } from './EcgWaveform.tsx'

function trace(bpm: number) {
  const svg = screen.getByRole('img', { name: `Tracé ECG à ${bpm} BPM` })
  return { group: svg.querySelector('g'), path: svg.querySelector('path') }
}

describe('EcgWaveform', () => {
  it('scrolls one beat per heartbeat and colours the trace by threshold', () => {
    const { rerender } = render(<EcgWaveform bpm={72} />)
    expect(trace(72).path?.style.stroke).toBe('var(--namib-green)')
    expect(trace(72).group?.style.animationDuration).toBe('0.86s')

    rerender(<EcgWaveform bpm={112} />)
    expect(trace(112).path?.style.stroke).toBe('var(--namib-amber)')

    rerender(<EcgWaveform bpm={144} />)
    expect(trace(144).path?.style.stroke).toBe('var(--namib-red)')
    expect(trace(144).group?.style.animationDuration).toBe('0.41s')
  })
})
