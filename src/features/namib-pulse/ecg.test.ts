import { describe, expect, it } from 'vitest'
import { ECG_BEAT_WIDTH, buildEcgPath, ecgBeatSeconds } from './ecg.ts'

describe('buildEcgPath', () => {
  it('chains identical beats that end on the baseline', () => {
    const path = buildEcgPath(3)
    expect(path.startsWith('M0 28 ')).toBe(true)
    expect(path.match(/L\d+ 6 /g)).toHaveLength(3)
    expect(path.endsWith(`H${3 * ECG_BEAT_WIDTH}`)).toBe(true)
  })

  it('always draws at least one beat', () => {
    expect(buildEcgPath(0)).toBe(buildEcgPath(1))
  })
})

describe('ecgBeatSeconds', () => {
  it('beats a whole resting range (70 to 79 BPM) at one rhythm, then changes band', () => {
    expect([70, 71, 75, 79].map(ecgBeatSeconds)).toEqual([0.8, 0.8, 0.8, 0.8])
    expect(ecgBeatSeconds(80)).toBe(0.71)
    expect(ecgBeatSeconds(142)).toBe(0.41)
  })

  it('never goes slower than 40 BPM', () => {
    expect(ecgBeatSeconds(0)).toBe(1.5)
  })
})
