import type { RunStats } from './types.ts'

/** Points des découvertes, bonus par imprévu maîtrisé et par jour vécu, malus par évacuation ; jamais négatif. */
export function score(stats: RunStats): number {
  return Math.max(0, stats.points + 15 * stats.incidentsHandled + 5 * stats.daysLived - 20 * stats.evacuations)
}

const RANKS: readonly { readonly below: number; readonly label: string }[] = [
  { below: 50, label: 'Bleu du désert' },
  { below: 150, label: 'Éclaireur' },
  { below: 300, label: 'Pisteur' },
]

export function rank(points: number): string {
  return RANKS.find((candidate) => points < candidate.below)?.label ?? 'Maître des dunes'
}
