import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TrailSegment } from './TrailSegment.tsx'

describe('TrailSegment', () => {
  it('draws a hidden decorative track between two offsets', () => {
    const { container, rerender } = render(<TrailSegment from="center" to="left" reached={false} />)
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg?.style.top).toBe('-98px')
    expect(container.querySelector('path')).toHaveAttribute('d', 'M0 0 C0 68.5 -54 68.5 -54 137')
    const ahead = svg?.getAttribute('class')

    rerender(<TrailSegment from="center" to="left" reached />)
    expect(container.querySelector('svg')?.getAttribute('class')).not.toBe(ahead)
  })
})
