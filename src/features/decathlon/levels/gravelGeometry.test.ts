import { describe, expect, it } from 'vitest'
import { countColumns, formatMeasure, GEOMETRY_COLUMNS, GRAVEL_GEOMETRY } from './gravelGeometry.ts'

describe('gravelGeometry', () => {
  it('unfolds the JSON grouped sizes (XS/S, M/L) into one row per size, XS to XL', () => {
    expect(GRAVEL_GEOMETRY.map((row) => row.size)).toEqual(['XS', 'S', 'M', 'L', 'XL'])
    expect(GRAVEL_GEOMETRY.find((row) => row.size === 'L')).toMatchObject({ handlebar: 440, crank: 172.5, stem: 90 })
  })

  it('keeps product-sheet columns apart from indicative frame geometry', () => {
    expect(countColumns('fiche') + countColumns('indicatif')).toBe(GEOMETRY_COLUMNS.length)
    expect(GEOMETRY_COLUMNS.filter((column) => column.source === 'indicatif').map((column) => column.key)).toEqual([
      'stack',
      'reach',
      'topTube',
      'seatTube',
    ])
  })

  it.each([
    [172.5, '172,5'],
    [10.88, '10,88'],
    [440, '440'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatMeasure(value)).toBe(expected)
  })
})
