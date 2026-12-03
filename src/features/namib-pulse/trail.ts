import type { PathOffset } from './types.ts'

/** Horizontal shift of a path node from the centre line, in CSS pixels. */
export const OFFSET_PX: Readonly<Record<PathOffset, number>> = { left: -54, center: 0, right: 54 }

/** Node (78) + label gap (6) + label line (17): must match .nodeBtn, .nodeWrap and .nodeLabel. */
const NODE_BLOCK_PX = 101
/** Vertical gap between two nodes: must match the .pathStage gap. */
const NODE_GAP_PX = 36
const NODE_CENTER_PX = 39

/** Vertical distance between the centres of two consecutive nodes. */
export const TRAIL_SPAN_PX = NODE_BLOCK_PX + NODE_GAP_PX
/** Offset of a trail segment from the top of the row of the node it leads to. */
export const TRAIL_TOP_PX = NODE_CENTER_PX - TRAIL_SPAN_PX
/** Width of the drawing box, wide enough for a left-to-right swing. */
export const TRAIL_WIDTH_PX = 2 * OFFSET_PX.right + 40

/** S-shaped dune track from the centre of the node above to the centre of the node below. */
export function trailSegmentPath(from: PathOffset, to: PathOffset): string {
  const x1 = OFFSET_PX[from]
  const x2 = OFFSET_PX[to]
  const middle = TRAIL_SPAN_PX / 2
  return `M${x1} 0 C${x1} ${middle} ${x2} ${middle} ${x2} ${TRAIL_SPAN_PX}`
}
