import { describe, expect, it, vi } from 'vitest'
import { CARD_ORDER, CARD_TITLES, EXPEDITION_PROFILES, createEventId, createInitialMissionState } from './defaults.ts'

describe('namib-flow defaults', () => {
  it('defines the 6 sequential cards and their titles', () => {
    expect(CARD_ORDER).toEqual([
      'health-check',
      'camp-maintenance',
      'expedition-select',
      'pack-check',
      'go-no-go',
      'raid-cockpit',
    ])
    for (const card of CARD_ORDER) {
      expect(CARD_TITLES[card].length).toBeGreaterThan(0)
    }
  })

  it('defines recon-3h and raid-4d expedition profiles', () => {
    expect(EXPEDITION_PROFILES['recon-3h'].durationHours).toBe(3)
    expect(EXPEDITION_PROFILES['raid-4d'].durationHours).toBe(96)
  })

  it('builds a valid initial mission state with deterministic timestamp', () => {
    const state = createInitialMissionState('2026-12-03T10:00:00.000Z')

    expect(state.currentCard).toBe('health-check')
    expect(state.vigilance).toBe('normal')
    expect(state.weather.airTempC).toBe(43)
    expect(state.campSystems).toHaveLength(4)
    expect(state.connectedDevices).toHaveLength(3)
    expect(state.physicalItems).toHaveLength(4)
    expect(state.events).toHaveLength(1)
    expect(state.updatedAt).toBe('2026-12-03T10:00:00.000Z')
  })

  it('creates unique event ids with crypto and deterministic fallback', () => {
    const idA = createEventId('evt')
    const idB = createEventId('evt')
    expect(idA).toMatch(/^evt-/)
    expect(idA).not.toBe(idB)

    vi.stubGlobal('crypto', undefined)
    const fallbackA = createEventId('fb')
    const fallbackB = createEventId('fb')
    expect(fallbackA).toMatch(/^fb-\d+$/)
    expect(fallbackA).not.toBe(fallbackB)
  })
})
