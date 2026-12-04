/**
 * Formats a simulated gauge (kept with decimals for smooth drift) as a whole percentage, rounded down like a
 * fuel gauge: it never shows a threshold as reached before it is (29.9 % reads 29 %, under the 30 % alert).
 */
export function formatPercent(value: number): string {
  return `${Math.floor(value)} %`
}

const FRENCH_DECIMAL = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, useGrouping: false })

/** French distance with at most one decimal, e.g. « 7,2 km ». */
export function formatKm(km: number): string {
  return `${FRENCH_DECIMAL.format(km)} km`
}
