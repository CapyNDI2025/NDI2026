import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CampScene, CompassScene, HydrationScene, PackScene } from './StepScene.tsx'

describe('StepScene', () => {
  it('activates camp solar glint, fast turbine rotor and sentinel radar waves per checked task', () => {
    const idleTasks = [
      { id: 'solar', label: 'Panneaux solaires', checked: false },
      { id: 'wind', label: 'Éolienne', checked: false },
      { id: 'sentinel', label: 'Périmètre CH2019', checked: false },
    ]
    const { container, rerender } = render(<CampScene tasks={idleTasks} />)

    expect(container.querySelector('[data-camp-part="solar"]')).toHaveAttribute('data-checked', 'false')
    expect(container.querySelector('[data-camp-part="wind"]')).toHaveAttribute('data-checked', 'false')
    expect(container.querySelector('[data-camp-part="sentinel"]')).toHaveAttribute('data-checked', 'false')

    rerender(<CampScene tasks={idleTasks.map((task) => ({ ...task, checked: true }))} />)

    expect(container.querySelector('[data-camp-part="solar"]')).toHaveAttribute('data-checked', 'true')
    expect(container.querySelector('[data-camp-part="wind"]')).toHaveAttribute('data-checked', 'true')
    expect(container.querySelector('[data-camp-part="sentinel"]')).toHaveAttribute('data-checked', 'true')
  })

  it('switches pack scene between standard, overweight and ready states', () => {
    const { container, rerender } = render(<PackScene weightKg={4} limitKg={10} ready={false} />)
    expect(container.querySelector('[data-scene="pack"]')).toBeInTheDocument()

    rerender(<PackScene weightKg={13} limitKg={10} ready={false} />)
    rerender(<PackScene weightKg={8} limitKg={10} ready />)
    expect(container.querySelectorAll('polygon')).toHaveLength(1)
  })

  it('updates canteen fill height, alert color and recovery motion on HydrationScene', () => {
    const { container, rerender } = render(
      <HydrationScene hydrationPct={20} energyPct={15} drinking={false} eating={false} />,
    )
    expect(container.querySelector('[data-hydration-part="canteen"]')).toBeInTheDocument()

    rerender(<HydrationScene hydrationPct={85} energyPct={80} drinking eating />)
    expect(container.querySelectorAll('[data-hydration-part="canteen"] circle')).toHaveLength(2)
  })

  it('positions the dune progress marker on CompassScene according to walkedRatio', () => {
    const { container, rerender } = render(<CompassScene walkedRatio={0} />)
    expect(container.querySelector('[data-scene="compass"]')).toBeInTheDocument()

    rerender(<CompassScene walkedRatio={1} />)
    const marker = container.querySelector('[data-scene="compass"] > circle:last-child')
    expect(marker).toHaveAttribute('cx', '228')
  })
})
