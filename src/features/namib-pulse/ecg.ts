/** Width, in SVG units, of one heartbeat in the scrolling ECG trace. */
export const ECG_BEAT_WIDTH = 80

const BASELINE = 28

/** One heartbeat starting at `x`: flat line, P wave, QRS spike, T wave, back to the baseline. */
function beatSegment(x: number): string {
  return [
    `H${x + 24}`,
    `Q${x + 28} ${BASELINE - 6} ${x + 32} ${BASELINE}`,
    `H${x + 38}`,
    `L${x + 41} ${BASELINE + 5}`,
    `L${x + 45} 6`,
    `L${x + 50} 46`,
    `L${x + 54} ${BASELINE}`,
    `H${x + 60}`,
    `Q${x + 66} ${BASELINE - 9} ${x + 72} ${BASELINE}`,
    `H${x + ECG_BEAT_WIDTH}`,
  ].join(' ')
}

/** Builds a trace of identical heartbeats, so shifting it by one beat width loops seamlessly. */
export function buildEcgPath(beats: number): string {
  const segments = Array.from({ length: Math.max(1, beats) }, (_, index) => beatSegment(index * ECG_BEAT_WIDTH))
  return `M0 ${BASELINE} ${segments.join(' ')}`
}

/**
 * Seconds per heartbeat, by 10 BPM bands (70 to 79 beat as 75), so the trace keeps one rhythm while the
 * living pulse wanders around its resting value instead of jumping at every sensor tick.
 */
export function ecgBeatSeconds(bpm: number): number {
  const band = Math.max(40, Math.floor(bpm / 10) * 10 + 5)
  return Number((60 / band).toFixed(2))
}
