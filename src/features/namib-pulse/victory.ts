import { formatPercent } from './format.ts'
import type { NamibPulseState } from './types.ts'

/** Colour family of a celebration element, mapped to the Duolingo palette tokens. */
export type VictoryAccent = 'gold' | 'blue' | 'red' | 'green'

export interface VictoryTile {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly accent: VictoryAccent
}

export interface Spark {
  readonly id: string
  readonly angle: number
  readonly distance: number
  readonly accent: VictoryAccent
}

const ACCENTS: readonly VictoryAccent[] = ['gold', 'blue', 'red', 'green']

const FRENCH_NUMBER = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, useGrouping: false })

/** The four numbers of the end-of-raid summary, each with its own colour like a lesson recap. */
export function victoryTiles(state: Pick<NamibPulseState, 'stats' | 'watch'>): readonly VictoryTile[] {
  return [
    { id: 'distance', label: 'Distance', value: `${FRENCH_NUMBER.format(state.stats.distanceKm)} km`, accent: 'gold' },
    { id: 'water', label: 'Eau bue', value: `${FRENCH_NUMBER.format(state.stats.waterConsumedMl)} ml`, accent: 'blue' },
    { id: 'peak', label: 'Pic maîtrisé', value: `${state.stats.peakBpm} BPM`, accent: 'red' },
    { id: 'vigilance', label: 'Vigilance', value: formatPercent(state.watch.vigilancePct), accent: 'green' },
  ]
}

/** Sparks bursting around the trophy: evenly spread, alternating reach, never random. */
export function sparks(count: number): readonly Spark[] {
  const total = Math.max(0, Math.floor(count))
  return Array.from({ length: total }, (_, index) => ({
    id: `spark-${index}`,
    angle: Math.round((360 / total) * index),
    distance: index % 2 === 0 ? 86 : 64,
    accent: ACCENTS[index % ACCENTS.length] ?? 'gold',
  }))
}
