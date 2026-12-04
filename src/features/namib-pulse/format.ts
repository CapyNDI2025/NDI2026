/**
 * Formats a simulated gauge (kept with decimals for smooth drift) as a whole percentage, rounded down like a
 * fuel gauge: it never shows a threshold as reached before it is (29.9 % reads 29 %, under the 30 % alert).
 */
export function formatPercent(value: number): string {
  return `${Math.floor(value)} %`
}
