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
  it('converts BPM to seconds per beat in 5 BPM steps', () => {
    expect(ecgBeatSeconds(60)).toBe(1)
    expect(ecgBeatSeconds(72)).toBe(ecgBeatSeconds(71))
    expect(ecgBeatSeconds(142)).toBe(0.43)
  })

  it('never goes slower than 40 BPM', () => {
    expect(ecgBeatSeconds(0)).toBe(1.5)
  })
})
