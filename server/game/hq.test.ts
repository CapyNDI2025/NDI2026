// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { act, GAME_NOW, outingRun, startRun, withMission } from '../testing/game-rules.ts'
import { applyHqAction } from './hq.ts'
import type { IncidentType, RunState } from './types.ts'

const DRAINED = startRun().mission.connectedDevices.map((device) => ({ ...device, batteryPct: 12, status: 'anomaly' as const }))

function struck(type: IncidentType): RunState {
  return act(outingRun('scientist', 'raid-4d', [{ atPct: 45, type }]), 'action=avancer').run
}

describe('applyHqAction: resupply', () => {
  it('fills every battery and packs water and food, once a day', () => {
    const run = withMission(startRun(), { connectedDevices: DRAINED })
    const first = applyHqAction(run, 'ravitailler', GAME_NOW)
    const second = applyHqAction(first.run, 'ravitailler', GAME_NOW)

    expect(first).toMatchObject({ accepted: true, message: 'Largage du QG reçu.' })
    expect(first.run.mission.connectedDevices.every((device) => device.batteryPct === 100 && device.status === 'ok')).toBe(true)
    expect(first.run.mission.physicalItems.map((item) => item.checked)).toEqual([true, true, false, false])
    expect(first.run.mission.events[0]).toMatchObject({ source: 'hq', message: 'Largage du QG reçu : batteries pleines, eau et vivres.' })
    expect(first.run.hqUsed).toEqual({ resupply: true, helico: false })
    expect(second).toEqual({ run: first.run, accepted: false, message: 'Ravitaillement déjà largué aujourd’hui.' })
  })

  it('is available again after a night', () => {
    const used = { ...startRun(), phase: 'day-over', hqUsed: { resupply: true, helico: true } } as const
    const morning = act(used, 'action=dormir').run

    expect(applyHqAction(morning, 'ravitailler', GAME_NOW).accepted).toBe(true)
  })
})

describe('applyHqAction: helicopter', () => {
  it('stays on the ground without an incident', () => {
    const run = outingRun('scientist', 'raid-4d', [])

    expect(applyHqAction(run, 'helico', GAME_NOW)).toEqual({ run, accepted: false, message: 'Aucun imprévu en cours : l’hélicoptère reste au sol.' })
  })

  it('rescues the adventurer from an alert and ends the day', () => {
    const rescue = applyHqAction(struck('storm'), 'helico', GAME_NOW)

    expect(rescue).toMatchObject({ accepted: true, message: 'Hélicoptère du QG : aventurier récupéré.' })
    expect(rescue.run).toMatchObject({ incident: null, outcome: 'rescued', phase: 'day-over', hqUsed: { helico: true } })
    expect(rescue.run.mission.activeAlert).toBeNull()
    expect(rescue.run.mission.events[0]).toMatchObject({ source: 'hq', message: 'Hélicoptère du QG : aventurier récupéré.' })
    expect(applyHqAction(rescue.run, 'helico', GAME_NOW).message).toBe('Hélicoptère déjà engagé aujourd’hui.')
  })

  it('also stops the dead man switch', () => {
    expect(applyHqAction(struck('deadman'), 'helico', GAME_NOW).run.mission.deadMan.active).toBe(false)
  })
})

describe('applyHqAction: mission over', () => {
  it('no longer intervenes once the mission is over', () => {
    const over = { ...startRun(), phase: 'mission-over' } as const

    expect(applyHqAction(over, 'ravitailler', GAME_NOW)).toMatchObject({ accepted: false, message: 'Mission terminée : le QG n’intervient plus.' })
    expect(applyHqAction(over, 'helico', GAME_NOW).accepted).toBe(false)
  })
})
