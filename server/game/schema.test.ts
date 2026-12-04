// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { autoplay, clumsy, preferRaid, rescued, startRun, withMission } from '../testing/game-rules.ts'
import { GAME_MIGRATIONS, isRunState, KEPT_EVENTS, MAX_RUNS, packRun, unpackRun } from './schema.ts'
import type { RunState } from './types.ts'

/** Ce que la base rend : la forme compacte, passée par JSON comme dans la colonne `data`. */
function stored(run: RunState): unknown {
  return JSON.parse(JSON.stringify(packRun(run)))
}

/** La partie telle qu'on l'attend après relecture : journal tronqué, identifiants raccourcis. */
function truncated(run: RunState): RunState {
  const events = run.mission.events.slice(0, KEPT_EVENTS).map((event) => ({ ...event, id: event.id.slice(0, 12) }))
  return JSON.parse(JSON.stringify({ ...run, mission: { ...run.mission, events } }))
}

describe('GAME_MIGRATIONS', () => {
  it('creates one table of runs, apart from the lifecycle migrations', () => {
    expect(GAME_MIGRATIONS.map((migration) => migration.id)).toEqual([101])
    expect(GAME_MIGRATIONS[0]?.sql).toContain('CREATE TABLE expedition_runs')
    expect([MAX_RUNS, KEPT_EVENTS]).toEqual([200, 8])
  })
})

describe('isRunState', () => {
  const run = startRun()

  it('accepts a run', () => {
    expect(isRunState(run)).toBe(true)
    expect(isRunState({ ...run, incident: { type: 'snake', mistakes: 0, device: null } })).toBe(true)
  })

  it.each([
    ['accountId', 1], ['seed', Number.NaN], ['role', 'pirate'], ['day', '1'], ['totalDays', null], ['phase', 'night'],
    ['outcome', 0], ['pending', {}], ['incident', 'snake'], ['condition', []], ['hqUsed', null], ['stats', 'none'],
    ['mission', { events: {} }], ['mission', null], ['version', 2],
  ])('rejects a run whose %s is %j', (field, value) => {
    expect(isRunState({ ...run, [field]: value })).toBe(false)
  })

  it('rejects anything but an object', () => {
    for (const value of [null, undefined, 'run', 1, [run]]) expect(isRunState(value)).toBe(false)
  })
})

describe('packRun / unpackRun', () => {
  it('stores only what differs from the morning the seed gives back', () => {
    const run = startRun()

    expect(Object.keys(Object(packRun(run).mission)).toSorted()).toEqual(['dayNumber', 'events', 'updatedAt'])
    expect(unpackRun(stored(run))).toEqual(truncated(run))
  })

  it('reduces an alert to its type, id and time', () => {
    const alerted = autoplay(startRun('medic', 7), clumsy).find((run) => run.mission.activeAlert !== null)
    const mission = alerted ? packRun(alerted).mission : null

    expect(alerted).toBeDefined()
    expect(Object.keys(Object(Object(mission).activeAlert)).toSorted()).toEqual(['id', 'triggeredAt', 'type'])
  })

  it('keeps an unknown alert whole', () => {
    const odd = { id: 'alert-x', triggeredAt: '', type: 'sandworm', title: 'Ver des sables' }
    const run = withMission(startRun(), { activeAlert: odd as unknown as RunState['mission']['activeAlert'] })

    expect(unpackRun(stored(run))?.mission.activeAlert).toEqual(odd)
  })

  it.each([
    ['explorer', preferRaid], ['medic', clumsy], ['logistician', rescued], ['scientist', preferRaid],
  ] as const)('gives back every state of a 30-day %s game, each under 4 KB', (role, driver) => {
    for (const run of autoplay(startRun(role, 30, `acc-${role}`), driver)) {
      expect(unpackRun(stored(run))).toEqual(truncated(run))
      expect(JSON.stringify(packRun(run)).length).toBeLessThan(4096)
    }
  })

  it('reads a mission without a day number as day 1', () => {
    const packed = Object(stored(startRun()))
    const mission = Object.fromEntries(Object.entries(packed.mission).filter(([key]) => key !== 'dayNumber'))

    expect(unpackRun({ ...packed, mission })?.mission.dayNumber).toBe(1)
  })

  it.each([
    ['not an object', 'run'],
    ['no seed', { mission: {} }],
    ['no mission', { seed: 1, mission: 'x' }],
    ['a bad run', { ...Object(stored(startRun())), role: 'pirate' }],
  ])('refuses %s', (_label, data) => {
    expect(unpackRun(data)).toBeNull()
  })
})
