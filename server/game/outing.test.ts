// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { ExpeditionRole } from '../../src/features/account-lifecycle/types.ts'
import { act, actAll, GAME_NOW, outingRun } from '../testing/game-rules.ts'
import { planDay } from './day.ts'
import { applyOutingAction, replyForm } from './outing.ts'
import type { IncidentType, RunState } from './types.ts'

const SOS = 'QrX16 a déclenché l’évacuation (SOS).'
/** De 20 à 100 % par paliers de 25. */
const FULL_WALK = ['action=avancer', 'action=avancer', 'action=avancer', 'action=avancer']

/** Raid parti à 20 %, avec un seul imprévu au palier de 45 %. */
function raidWith(type: IncidentType, role: ExpeditionRole = 'logistician'): RunState {
  return outingRun(role, 'raid-4d', [{ atPct: 45, type }])
}

/** Le même raid, imprévu déjà déclenché. */
function struck(type: IncidentType, role: ExpeditionRole = 'logistician'): RunState {
  return act(raidWith(type, role), 'action=avancer').run
}

describe('applyOutingAction: advancing', () => {
  it('walks 25 % per step and triggers the planned incident at its step', () => {
    const result = act(raidWith('snake'), 'action=avancer')

    expect(result.accepted).toBe(true)
    expect(result.message).toBe('Imprévu à 45 % : serpent ! Commande : action=acquitter')
    expect(result.run.incident).toEqual({ type: 'snake', mistakes: 0, device: null })
    expect(result.run.mission.activeAlert?.type).toBe('snake')
    expect(result.run.pending).toEqual([])
  })

  it('reports the progress when nothing happens', () => {
    expect(act(outingRun('medic', 'recon-3h', []), 'action=avancer')).toMatchObject({ accepted: true, message: 'Progression : 45 %.' })
  })

  it('lets the explorer cover two steps per action in a raid only', () => {
    expect(act(outingRun('explorer', 'raid-4d', []), 'action=avancer').run.mission.raidProgressPct).toBe(70)
    expect(act(outingRun('explorer', 'recon-3h', []), 'action=avancer').run.mission.raidProgressPct).toBe(45)
  })

  it('starts the matching danger for each incident', () => {
    expect(struck('storm').mission.weather.stormImminent).toBe(true)
    expect(struck('heatstroke').mission.activeAlert?.type).toBe('heatstroke')
    expect(struck('deadman').mission.deadMan.active).toBe(true)
  })

  it('drains the seeded device on a critical battery', () => {
    const { incident, mission } = struck('battery')

    expect(incident?.type).toBe('battery')
    expect(['radio', 'qrx16']).toContain(incident?.device)
    expect(mission.connectedDevices.find((device) => device.id === incident?.device)).toMatchObject({ batteryPct: 12, status: 'anomaly' })
  })

  it('refuses anything else than advancing or evacuating without an incident', () => {
    const run = outingRun('medic', 'recon-3h', [])
    const result = act(run, 'action=dormir')

    expect(result).toEqual({ run, accepted: false, message: 'Pas maintenant : sortie en cours. Commande : action=avancer' })
    expect(result.run).toBe(run)
  })
})

describe('applyOutingAction: incidents', () => {
  it('counts a wrong answer, accepts the right one, then reaches the raid discovery', () => {
    const wrong = act(struck('snake'), 'action=avancer')
    const handled = act(wrong.run, 'action=acquitter')
    const done = actAll(handled.run, ['action=avancer', 'action=avancer', 'action=avancer'])
    const find = planDay(done.run.seed, 1).raidFind

    expect(wrong).toMatchObject({ accepted: false, message: 'Mauvaise réponse (imprévu : serpent) : erreur 1/2. Commande : action=acquitter' })
    expect(wrong.run.incident?.mistakes).toBe(1)
    expect(handled).toMatchObject({ accepted: true, message: 'Imprévu maîtrisé : serpent.' })
    expect(handled.run.incident).toBeNull()
    expect(handled.run.mission.activeAlert).toBeNull()
    expect(handled.run.stats.incidentsHandled).toBe(1)
    expect(done).toMatchObject({ accepted: true, message: `Sortie réussie ! Découverte : ${find.label} (+40 points).` })
    expect(done.run).toMatchObject({ phase: 'day-over', outcome: 'success' })
    expect(done.run.stats).toMatchObject({ outingsDone: 1, discoveries: [find.label], points: find.points })
    expect(done.run.mission.events[0]?.message).toBe(`Découverte : ${find.label} (+40 points).`)
  })

  it('evacuates by itself after two mistakes', () => {
    const result = actAll(struck('storm'), ['action=avancer', 'action=dormir'])

    expect(result).toMatchObject({ accepted: false, message: SOS })
    expect(result.run).toMatchObject({ phase: 'day-over', outcome: 'evacuated', incident: null })
    expect(result.run.stats.evacuations).toBe(1)
    expect(result.run.mission.activeAlert).toBeNull()
    expect(result.run.mission.evacuation).toMatchObject({ active: true, destination: 'camp' })
  })

  it('forgives the medic a first mistake on a heatstroke, and only that one', () => {
    const twice = actAll(struck('heatstroke', 'medic'), ['action=avancer', 'action=avancer'])

    expect(twice.run.incident).toMatchObject({ mistakes: 1, graceUsed: true })
    expect(act(struck('heatstroke', 'medic'), 'action=avancer').message).toMatch(/rattrapé par ton œil de médecin/)
    expect(act(twice.run, 'action=avancer')).toMatchObject({ accepted: false, message: SOS })
    expect(act(struck('snake', 'medic'), 'action=avancer').run.incident?.mistakes).toBe(1)
  })

  it('wants the drained device recharged, at the cost of one step', () => {
    const run = struck('battery')
    const device = run.incident?.device ?? 'radio'
    const other = device === 'radio' ? 'qrx16' : 'radio'
    const fixed = act(run, `action=recharger&appareil=${device}`)

    expect(act(run, `action=recharger&appareil=${other}`).run.incident?.mistakes).toBe(1)
    expect(fixed.accepted).toBe(true)
    expect(fixed.run.mission.raidProgressPct).toBe(20)
    expect(fixed.run.mission.connectedDevices.find((candidate) => candidate.id === device)?.batteryPct).toBe(85)
  })

  it('clears the dead man switch when the adventurer answers', () => {
    const alive = act(struck('deadman'), 'action=vivant')

    expect(alive.accepted).toBe(true)
    expect(alive.run.mission.deadMan.active).toBe(false)
  })

  it('handles three raid incidents in a row for the explorer', () => {
    const run = outingRun('explorer', 'raid-4d', [{ atPct: 45, type: 'snake' }, { atPct: 70, type: 'deadman' }, { atPct: 95, type: 'battery' }])
    const first = act(run, 'action=avancer').run
    const second = actAll(first, ['action=acquitter', 'action=avancer']).run
    const third = actAll(second, ['action=vivant', 'action=avancer']).run
    const done = actAll(third, [replyForm(third.incident!), 'action=avancer'])

    expect([first, second, third].map((state) => state.incident?.type)).toEqual(['snake', 'deadman', 'battery'])
    expect(third.mission.raidProgressPct).toBe(100)
    expect(done.run).toMatchObject({ phase: 'day-over', outcome: 'success' })
    expect(done.run.stats.incidentsHandled).toBe(3)
  })
})

describe('applyOutingAction: evacuation and discoveries', () => {
  it('evacuates on request, with or without an incident', () => {
    const calm = act(outingRun('medic', 'recon-3h', []), 'action=evacuer&vers=heliport')
    const danger = act(struck('snake'), 'action=evacuer&vers=camp')

    expect(calm).toMatchObject({ accepted: true, message: 'Évacuation engagée : QrX16 te ramène.' })
    expect(calm.run.mission.evacuation.destination).toBe('helipad')
    expect(danger.run).toMatchObject({ phase: 'day-over', outcome: 'evacuated', incident: null })
    expect(danger.run.stats.evacuations).toBe(1)
  })

  it('doubles the scientist points and pays the recon find', () => {
    const raid = actAll(outingRun('scientist', 'raid-4d', []), FULL_WALK)
    const recon = actAll(outingRun('explorer', 'recon-3h', []), FULL_WALK)

    expect(raid.run.stats.points).toBe(80)
    expect(recon.run.stats.points).toBe(10)
    expect(recon.run.stats.discoveries).toEqual([planDay(recon.run.seed, 1).reconFind.label])
  })

  it('keeps only the ten latest discovery labels', () => {
    const start = outingRun('explorer', 'recon-3h', [])
    const labels = Array.from({ length: 10 }, (_, index) => `Trouvaille ${index}`)
    const run = { ...start, stats: { ...start.stats, discoveries: labels, points: 100 } }
    const done = actAll(run, FULL_WALK).run

    expect(done.stats.discoveries).toHaveLength(10)
    expect(done.stats.discoveries[0]).toBe('Trouvaille 1')
    expect(done.stats.discoveries.at(-1)).toBe(planDay(run.seed, 1).reconFind.label)
    expect(done.stats.points).toBe(110)
  })
})

describe('replyForm', () => {
  it('gives the one command that settles each incident', () => {
    expect(replyForm({ type: 'snake', mistakes: 0, device: null })).toBe('action=acquitter')
    expect(replyForm({ type: 'deadman', mistakes: 0, device: null })).toBe('action=vivant')
    expect(replyForm({ type: 'battery', mistakes: 0, device: 'qrx16' })).toBe('action=recharger&appareil=qrx16')
  })

  it('is used directly by the outing rules', () => {
    const run = struck('heatstroke')

    expect(applyOutingAction(run, { kind: 'acquitter' }, GAME_NOW).accepted).toBe(true)
  })
})
