import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CountdownRing } from './CountdownRing.tsx'

describe('CountdownRing', () => {
  it('keeps the countdown text readable in the centre and hides the ring from assistive technologies', () => {
    const { container } = render(
      <CountdownRing fraction={0.75} urgency="reminder">
        <output>3 j 4 h</output>
      </CountdownRing>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('3 j 4 h')
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(container.firstChild).toHaveAttribute('data-urgency', 'reminder')
  })

  it.each([
    [1, '0'],
    [0.25, '0.75'],
    [0, '1'],
  ])('empties the arc for a fraction of %d', (fraction, offset) => {
    const { container } = render(
      <CountdownRing fraction={fraction} urgency="calm">
        <span>texte</span>
      </CountdownRing>,
    )
    const arc = container.querySelectorAll('circle')[1]
    expect(arc).toHaveAttribute('pathLength', '1')
    expect(arc).toHaveStyle({ strokeDashoffset: offset })
  })
})
