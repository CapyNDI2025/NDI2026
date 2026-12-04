// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { rank, score } from './score.ts'
import type { RunStats } from './types.ts'

const NOTHING: RunStats = { daysLived: 0, outingsDone: 0, discoveries: [], incidentsHandled: 0, evacuations: 0, points: 0 }

describe('score', () => {
  it('adds the finds, 15 per incident and 5 per day, minus 20 per evacuation', () => {
    expect(score({ ...NOTHING, points: 40, incidentsHandled: 2, daysLived: 3, evacuations: 1 })).toBe(65)
    expect(score(NOTHING)).toBe(0)
  })

  it('never goes under zero', () => {
    expect(score({ ...NOTHING, daysLived: 1, evacuations: 3 })).toBe(0)
  })
})

describe('rank', () => {
  it.each([
    [0, 'Bleu du désert'],
    [49, 'Bleu du désert'],
    [50, 'Éclaireur'],
    [65, 'Éclaireur'],
    [149, 'Éclaireur'],
    [150, 'Pisteur'],
    [299, 'Pisteur'],
    [300, 'Maître des dunes'],
    [5000, 'Maître des dunes'],
  ])('ranks %d points as %s', (points, label) => {
    expect(rank(points)).toBe(label)
  })
})
