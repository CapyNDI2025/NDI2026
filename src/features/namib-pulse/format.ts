/** Formats a simulated gauge (kept with decimals for smooth drift) as a whole percentage. */
export function formatPercent(value: number): string {
  return `${Math.round(value)} %`
}
