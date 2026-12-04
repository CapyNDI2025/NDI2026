import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { JOURNEY_STEPS } from '../defaults.ts'
import { MetricIcon, QrX16Avatar, StepIllustration } from './IllustratedIcons.tsx'

describe('IllustratedIcons', () => {
  it('renders custom SVG illustrations for all 6 journey steps, metrics and QrX16 moods', () => {
    const { container } = render(
      <div>
        {JOURNEY_STEPS.map((s) => (
          <StepIllustration key={s.id} stepId={s.id} />
        ))}
        <MetricIcon kind="heart" />
        <MetricIcon kind="drop" />
        <MetricIcon kind="bolt" />
        <MetricIcon kind="temp" />
        <MetricIcon kind="watch" />
        <QrX16Avatar mood="calm" />
        <QrX16Avatar mood="attentive" />
        <QrX16Avatar mood="alert" />
      </div>,
    )

    expect(container.querySelectorAll('svg')).toHaveLength(14)
    expect(screen.getByRole('img', { name: 'Mascotte QrX16 alert' })).toBeInTheDocument()
  })
})
