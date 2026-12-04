// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { ExpeditionRole } from '../../src/features/account-lifecycle/types.ts'
import type { ConnectedDevice, ExpeditionProfileId } from '../../src/features/namib-flow/types.ts'
import { GAME_NOW, startRun, withMission } from '../testing/game-rules.ts'
import { planDay } from './day.ts'
import { restart, sleep } from './night.ts'
import type { Outcome, RunState } from './types.ts'

interface Evening {
  readonly role?: ExpeditionRole
  readonly day?: number
  readonly totalDays?: number
  readonly profile?: ExpeditionProfileId
  readonly outcome?: Outcome
}

/** Soirée d'un jour de mission, après la sortie voulue. */
function evening({ role = 'explorer', day = 1, totalDays = 7, profile = 'recon-3h', outcome = 'success' }: Evening): RunState {
  const run = withMission(startRun(role, totalDays), { expeditionProfile: profile, currentCard: 'raid-cockpit', raidProgressPct: 100 })
  return {
    ...run, day, phase: 'day-over', outcome, pending: [{ atPct: 95, type: 'storm' }],
    incident: null, hqUsed: { resupply: true, helico: true },
  }
}

function batteries(devices: readonly ConnectedDevice[]): readonly [number, string][] {
  return devices.map((device) => [device.batteryPct, device.status])
}

describe('sleep', () => {
  it('wakes up rested on the next morning after a recon', () => {
    const run = evening({})
    const next = sleep(run, GAME_NOW)

    expect(next).toMatchObject({
      day: 2, phase: 'cards', outcome: 'none', pending: [], incident: null,
      condition: { fatigue: 'fresh', hydration: 'good' }, hqUsed: { resupply: false, helico: false },
    })
    expect(next.stats.daysLived).toBe(1)
    expect(next.mission).toMatchObject({
      dayNumber: 2, currentCard: 'health-check', expeditionProfile: 'recon-3h', raidProgressPct: 0, activeAlert: null,
      weather: planDay(run.seed, 2).weather,
      health: { fatigue: 'fresh', hydration: 'good', confirmed: false },
      deadMan: { active: false }, evacuation: { active: false },
    })
    expect(next.mission.physicalItems.some((item) => item.checked)).toBe(false)
    expect(next.mission.events[0]?.message).toBe('Jour 2/7 : réveil au camp (frais, hydratation bonne).')
  })

  it('jumps four days after a raid', () => {
    const next = sleep(evening({ profile: 'raid-4d' }), GAME_NOW)

    expect(next).toMatchObject({ day: 5, phase: 'cards', condition: { fatigue: 'tired', hydration: 'moderate' } })
    expect(next.stats.daysLived).toBe(4)
  })

  it('ends the mission on the last day when the jump overshoots it', () => {
    expect(sleep(evening({ profile: 'raid-4d', day: 5 }), GAME_NOW)).toMatchObject({ day: 7, phase: 'mission-over', outcome: 'none', pending: [] })
    expect(sleep(evening({ day: 7 }), GAME_NOW)).toMatchObject({ day: 7, phase: 'mission-over' })
    expect(sleep(evening({ profile: 'raid-4d', day: 3 }), GAME_NOW)).toMatchObject({ day: 7, phase: 'cards' })
  })

  it.each([
    ['raid-4d', 3, 2, 6],
    ['raid-4d', 4, 3, 7],
    ['raid-4d', 5, 4, 7],
    ['raid-4d', 7, 6, 7],
    ['recon-3h', 7, 6, 7],
  ] as const)('counts days lived up to the end of the mission only (%s on day %d: %d → %d)', (profile, day, before, after) => {
    const run = evening({ profile, day })
    const next = sleep({ ...run, stats: { ...run.stats, daysLived: before } }, GAME_NOW)

    expect(next.stats.daysLived).toBe(after)
  })

  it.each([
    ['postponed', 'raid-4d', 1, 'fresh', 'good'],
    ['evacuated', 'raid-4d', 4, 'exhausted', 'low'],
    ['evacuated', 'recon-3h', 1, 'exhausted', 'low'],
    ['rescued', 'raid-4d', 4, 'tired', 'moderate'],
    ['rescued', 'recon-3h', 1, 'tired', 'moderate'],
  ] as const)('wakes up after a %s %s %d day(s) later, %s and %s', (outcome, profile, days, fatigue, hydration) => {
    const next = sleep(evening({ outcome, profile, totalDays: 30 }), GAME_NOW)

    expect(next.day).toBe(1 + days)
    expect(next.condition).toEqual({ fatigue, hydration })
    expect(next.mission.health).toMatchObject({ fatigue, hydration })
  })

  it('never lets the medic wake up exhausted', () => {
    expect(sleep(evening({ role: 'medic', outcome: 'evacuated' }), GAME_NOW).condition).toEqual({ fatigue: 'tired', hydration: 'low' })
  })

  it('drains each battery overnight, half as much for the logistician', () => {
    expect(batteries(sleep(evening({}), GAME_NOW).mission.connectedDevices)).toEqual([[77, 'ok'], [73, 'ok'], [79, 'ok']])
    expect(batteries(sleep(evening({ role: 'logistician' }), GAME_NOW).mission.connectedDevices)).toEqual([[85, 'ok'], [81, 'ok'], [87, 'ok']])
  })

  it('flags a battery under 25 % and never drains it under 5 %', () => {
    const run = evening({})
    const connectedDevices = run.mission.connectedDevices.map((device, index) => ({ ...device, batteryPct: [39, 30, 10][index] ?? 0 }))
    const next = sleep(withMission(run, { connectedDevices }), GAME_NOW)

    expect(batteries(next.mission.connectedDevices)).toEqual([[24, 'anomaly'], [15, 'anomaly'], [5, 'anomaly']])
  })

  it('gives the logistician water and food every morning', () => {
    const items = sleep(evening({ role: 'logistician' }), GAME_NOW).mission.physicalItems

    expect(items.map((item) => item.checked)).toEqual([true, true, false, false])
  })

  it('keeps the eight latest events under the wake-up line', () => {
    const run = evening({})
    const events = Array.from({ length: 12 }, (_, index) => ({ id: `e${index}`, timestamp: GAME_NOW, source: 'system' as const, severity: 'info' as const, message: `Événement ${index}` }))
    const next = sleep(withMission(run, { events }), GAME_NOW)

    expect(next.mission.events).toHaveLength(9)
    expect(next.mission.events.slice(1).map((event) => event.message)).toEqual(events.slice(0, 8).map((event) => event.message))
  })
})

describe('restart', () => {
  it('starts the same adventurer over on day 1', () => {
    const played = { ...evening({ role: 'medic', totalDays: 12, day: 9 }), stats: { ...startRun().stats, points: 120 } }
    const fresh = restart(played, GAME_NOW)

    expect(fresh).toMatchObject({ accountId: 'acc-1', role: 'medic', totalDays: 12, day: 1, phase: 'cards', outcome: 'none' })
    expect(fresh.stats.points).toBe(0)
  })
})
