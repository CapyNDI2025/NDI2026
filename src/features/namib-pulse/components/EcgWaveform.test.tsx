import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EcgWaveform } from './EcgWaveform.tsx'

describe('EcgWaveform', () => {
  it('scales ECG animation speed and stroke color with BPM thresholds', () => {
    const { rerender } = render(<EcgWaveform bpm={72} />)
    let path = screen.getByRole('img', { name: 'Tracé ECG à 72 BPM' }).querySelector('path')
    expect(path?.style.stroke).toBe('var(--namib-green)')
    expect(path?.style.animationDuration).toBe('0.83s')

    rerender(<EcgWaveform bpm={112} />)
    path = screen.getByRole('img', { name: 'Tracé ECG à 112 BPM' }).querySelector('path')
    expect(path?.style.stroke).toBe('var(--namib-amber)')

    rerender(<EcgWaveform bpm={144} />)
    path = screen.getByRole('img', { name: 'Tracé ECG à 144 BPM' }).querySelector('path')
    expect(path?.style.stroke).toBe('var(--namib-red)')
    expect(path?.style.animationDuration).toBe('0.42s')
  })
})
