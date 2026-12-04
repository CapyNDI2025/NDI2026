import { describe, expect, it, vi } from 'vitest'
import { JOURNEY_STEPS, createInitialPulseState, createPulseEventId } from './defaults.ts'
import { weatherAt } from '../environment/weather.ts'

/** 14 h in Namibia, in the heat of the afternoon. */
const TWO_PM_IN_NAMIBIA = '2026-12-03T12:00:00.000Z'

describe('namib-pulse defaults', () => {
  it('defines 6 journey steps with S-curve offsets', () => {
    expect(JOURNEY_STEPS.map((s) => s.id)).toEqual([
      'camp-check',
      'pack-prep',
      'dune-stress',
      'thirst-hunger',
      'desert-nav',
      'helipad-finish',
    ])
    expect(JOURNEY_STEPS.map((s) => s.offset)).toEqual(['center', 'left', 'right', 'center', 'left', 'center'])
  })

  it('builds initial watch telemetry and checklist state deterministically', () => {
    const state = createInitialPulseState(TWO_PM_IN_NAMIBIA)
    expect(state.watch).toEqual({
      bpm: 74,
      hydrationPct: 78,
      energyPct: 82,
      ambientTempC: weatherAt(Date.parse(TWO_PM_IN_NAMIBIA), state.dayNumber).airC,
      vigilancePct: 97,
    })
    expect(state.watch.ambientTempC).toBeGreaterThanOrEqual(44)
    expect(state.campTasks).toHaveLength(3)
    expect(state.connectedGear).toHaveLength(3)
    expect(state.packItems).toHaveLength(6)
    expect(state.unlockedIndex).toBe(0)
    expect(state.activeStep).toBeNull()
  })

  it('creates unique ids with crypto and deterministic fallback', () => {
    expect(createPulseEventId('a')).not.toBe(createPulseEventId('a'))
    vi.stubGlobal('crypto', undefined)
    const first = createPulseEventId('fb')
    const second = createPulseEventId('fb')
    expect(first).toMatch(/^fb-\d+$/)
    expect(first).not.toBe(second)
    vi.unstubAllGlobals()
  })
})
