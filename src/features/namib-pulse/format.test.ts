import { describe, expect, it } from 'vitest'
import { formatPercent } from './format.ts'

describe('formatPercent', () => {
  it('rounds simulated gauges to whole percentages', () => {
    expect(formatPercent(69.3)).toBe('69 %')
    expect(formatPercent(59.5)).toBe('60 %')
    expect(formatPercent(0)).toBe('0 %')
    expect(formatPercent(100)).toBe('100 %')
  })
})
