import { TRAIL_SPAN_PX, TRAIL_TOP_PX, TRAIL_WIDTH_PX, trailSegmentPath } from '../trail.ts'
import type { PathOffset } from '../types.ts'
import styles from '../pulse.module.css'

interface TrailSegmentProps {
  readonly from: PathOffset
  readonly to: PathOffset
  readonly reached: boolean
}

/** Stretch of dune track drawn behind the path, solid once reached, dotted footprints ahead. */
export function TrailSegment({ from, to, reached }: TrailSegmentProps) {
  return (
    <svg
      className={`${styles.trail} ${reached ? styles.trailReached : ''}`}
      width={TRAIL_WIDTH_PX}
      height={TRAIL_SPAN_PX}
      viewBox={`${-TRAIL_WIDTH_PX / 2} 0 ${TRAIL_WIDTH_PX} ${TRAIL_SPAN_PX}`}
      style={{ top: TRAIL_TOP_PX }}
      aria-hidden="true"
    >
      <path d={trailSegmentPath(from, to)} />
    </svg>
  )
}
