import { describe, expect, it } from 'vitest'
import { formatPercent } from './format.ts'

describe('formatPercent', () => {
  it.each([
    [69.3, '69 %'],
    [59.5, '59 %'],
    [0, '0 %'],
    [100, '100 %'],
  ])('shows %f as %s', (value, text) => {
    expect(formatPercent(value)).toBe(text)
  })

  it('never shows a gauge that is under its threshold as reaching it', () => {
    expect(formatPercent(29.9)).toBe('29 %')
    expect(formatPercent(49.9)).toBe('49 %')
  })
})
