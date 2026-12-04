import styles from './Sparkline.module.css'

interface SparklineProps {
  readonly values: readonly number[]
  /** Résumé textuel des données, lu à la place du dessin. */
  readonly label: string
}

const WIDTH = 200
const HEIGHT = 48
const INSET = 4
const BASELINE = HEIGHT - INSET

/** Points répartis sur la largeur ; la hauteur suit la plus grande valeur, au moins 1 pour qu'une série nulle reste à plat. */
function plot(values: readonly number[]): readonly (readonly [number, number])[] {
  const max = Math.max(1, ...values)
  const step = (WIDTH - 2 * INSET) / Math.max(1, values.length - 1)
  return values.map((value, index) => [INSET + index * step, BASELINE - (value / max) * (HEIGHT - 2 * INSET)])
}

/** Mini-courbe SVG dessinée à la main : aire teintée, trait, et un point sur la dernière valeur. */
export function Sparkline({ values, label }: SparklineProps) {
  const points = plot(values)
  const line = points.map(([x, y]) => `${x},${y}`).join(' ')
  const last = points.at(-1)
  return (
    <svg className={styles.sparkline} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}>
      <polygon className={styles.area} points={`${INSET},${BASELINE} ${line} ${WIDTH - INSET},${BASELINE}`} />
      <polyline className={styles.line} points={line} />
      {last && <circle className={styles.dot} cx={last[0]} cy={last[1]} r={3} />}
    </svg>
  )
}
