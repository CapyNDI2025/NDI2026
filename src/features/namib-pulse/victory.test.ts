import { describe, expect, it } from 'vitest'
import { createInitialPulseState } from './defaults.ts'
import { sparks, victoryTiles } from './victory.ts'

const base = createInitialPulseState('2026-12-03T12:00:00.000Z')

describe('victoryTiles', () => {
  it('summarises the raid in four coloured numbers', () => {
    const tiles = victoryTiles({ ...base, stats: { distanceKm: 9, peakBpm: 145, waterConsumedMl: 500 } })
    expect(tiles.map((tile) => `${tile.label}: ${tile.value}`)).toEqual([
      'Distance: 9 km',
      'Eau bue: 500 ml',
      'Pic maîtrisé: 145 BPM',
      'Vigilance: 97 %',
    ])
    expect(new Set(tiles.map((tile) => tile.accent)).size).toBe(4)
  })

  it('writes decimals the French way, without thousands spaces', () => {
    const [distance, water] = victoryTiles({ ...base, stats: { distanceKm: 7.2, peakBpm: 120, waterConsumedMl: 1500 } })
    expect(distance?.value).toBe('7,2 km')
    expect(water?.value).toBe('1500 ml')
  })
})

describe('sparks', () => {
  it('spreads the sparks evenly with alternating reach and colours', () => {
    const burst = sparks(4)
    expect(burst.map((spark) => spark.angle)).toEqual([0, 90, 180, 270])
    expect(burst.map((spark) => spark.distance)).toEqual([86, 64, 86, 64])
    expect(burst.map((spark) => spark.accent)).toEqual(['gold', 'blue', 'red', 'green'])
    expect(new Set(burst.map((spark) => spark.id)).size).toBe(4)
  })

  it('returns no spark for an empty or negative count', () => {
    expect(sparks(0)).toEqual([])
    expect(sparks(-3)).toEqual([])
  })
})
