import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Sparkline } from './Sparkline.tsx'

function drawing(values: readonly number[]) {
  render(<Sparkline values={values} label="Résumé des données" />)
  const svg = screen.getByRole('img', { name: 'Résumé des données' })
  return {
    line: svg.querySelector('polyline')?.getAttribute('points'),
    area: svg.querySelector('polygon')?.getAttribute('points'),
    dot: svg.querySelector('circle'),
  }
}

describe('Sparkline', () => {
  it('scales the points to the largest value and marks the last one', () => {
    const { line, area, dot } = drawing([0, 2, 4])

    expect(line).toBe('4,44 100,24 196,4')
    expect(area).toBe('4,44 4,44 100,24 196,4 196,44')
    expect(dot).toHaveAttribute('cx', '196')
    expect(dot).toHaveAttribute('cy', '4')
  })

  it('keeps a series of zeros flat on the baseline', () => {
    expect(drawing([0, 0]).line).toBe('4,44 196,44')
  })

  it('draws nothing but its label without data', () => {
    const { line, dot } = drawing([])

    expect(line).toBe('')
    expect(dot).toBeNull()
  })
})
