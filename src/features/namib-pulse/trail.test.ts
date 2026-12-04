import { describe, expect, it } from 'vitest'
import { OFFSET_PX, TRAIL_SPAN_PX, TRAIL_TOP_PX, TRAIL_WIDTH_PX, trailSegmentPath } from './trail.ts'

describe('trail geometry', () => {
  it('spans from one node centre to the next', () => {
    expect(TRAIL_SPAN_PX).toBe(137)
    expect(TRAIL_TOP_PX).toBe(-98)
    expect(TRAIL_WIDTH_PX).toBeGreaterThan(OFFSET_PX.right - OFFSET_PX.left)
  })

  it('draws an S curve between the two offsets', () => {
    expect(trailSegmentPath('center', 'left')).toBe('M0 0 C0 68.5 -54 68.5 -54 137')
    expect(trailSegmentPath('left', 'right')).toBe('M-54 0 C-54 68.5 54 68.5 54 137')
  })
})
