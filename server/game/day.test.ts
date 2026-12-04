// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { computePackRequirements } from '../../src/features/namib-flow/logic.ts'
import { GAME_NOW, startRun } from '../testing/game-rules.ts'
import { type DayPlan, dayEvent, morningMission, planDay, withRolePerk } from './day.ts'
import { seedOf } from './random.ts'

const CAMP_IDS = ['solar', 'wind', 'qrx16', 'ch2019']
const STEPS = [45, 70, 95]
const FINDS = [
  'Fossile de welwitschia', 'Éclat de météorite', 'Oasis cachée', 'Gravure rupestre',
  'Nid de vautours', 'Rose des sables', 'Squelette d’oryx', 'Géode',
]
const DAYS = Array.from({ length: 400 }, (_, index) => index + 1)

function plansOf(account: string): readonly DayPlan[] {
  return DAYS.map((day) => planDay(seedOf(account), day))
}

function expectWeatherBounds({ weather }: DayPlan): void {
  const { airTempC, groundTempC, windKmh, humidityPct } = weather
  expect(airTempC).toBeGreaterThanOrEqual(34)
  expect(airTempC).toBeLessThanOrEqual(46)
  expect(groundTempC).toBe(airTempC + 20)
  expect(windKmh).toBeGreaterThanOrEqual(8)
  expect(windKmh).toBeLessThanOrEqual(37)
  expect(humidityPct).toBeGreaterThanOrEqual(8)
  expect(humidityPct).toBeLessThanOrEqual(30)
  expect(weather.stormImminent).toBe(false)
  expect(weather.forecastSummary).toContain(`Sol ${groundTempC} °C · vent ${windKmh} km/h · humidité ${humidityPct} % · `)
}

function expectedRisk(airTempC: number, windKmh: number): string {
  if (windKmh >= 36 || airTempC >= 46) return 'critical'
  return airTempC >= 42 ? 'elevated' : 'normal'
}

function expectIncidentBounds(plan: DayPlan): void {
  expect(plan.recon.length).toBeLessThanOrEqual(1)
  expect(plan.raid.length).toBeGreaterThanOrEqual(1)
  expect(plan.raid.length).toBeLessThanOrEqual(3)
  for (const incident of [...plan.recon, ...plan.raid]) expect(STEPS).toContain(incident.atPct)
  const steps = plan.raid.map((incident) => incident.atPct)
  expect(steps).toEqual([...new Set(steps)].toSorted((a, b) => a - b))
}

function expectFindBounds(plan: DayPlan): void {
  expect(new Set(plan.anomalies).size).toBe(plan.anomalies.length)
  expect(plan.anomalies.length).toBeLessThanOrEqual(2)
  for (const id of plan.anomalies) expect(CAMP_IDS).toContain(id)
  expect(FINDS).toContain(plan.reconFind.label)
  expect(FINDS).toContain(plan.raidFind.label)
  expect(plan.reconFind.points).toBe(10)
  expect(plan.raidFind.points).toBe(40)
}

describe('planDay', () => {
  it('is a pure function of the seed and the day', () => {
    expect(planDay(seedOf('acc-1'), 3)).toEqual(planDay(seedOf('acc-1'), 3))
    expect(planDay(seedOf('acc-1'), 3)).not.toEqual(planDay(seedOf('acc-1'), 4))
    expect(planDay(seedOf('acc-1'), 3)).not.toEqual(planDay(seedOf('acc-2'), 3))
  })

  it.each(['acc-1', 'acc-2', 'compte-42'])('keeps every bound over 400 days of %s', (account) => {
    for (const plan of plansOf(account)) {
      expectWeatherBounds(plan)
      expect(plan.weather.risk).toBe(expectedRisk(plan.weather.airTempC, plan.weather.windKmh))
      expectIncidentBounds(plan)
      expectFindBounds(plan)
    }
  })

  it('reaches every shape of day without making critical weather common', () => {
    const plans = [...plansOf('acc-1'), ...plansOf('acc-2')]
    const critical = plans.filter((plan) => plan.weather.risk === 'critical').length / plans.length

    expect(new Set(plans.map((plan) => plan.weather.risk))).toEqual(new Set(['normal', 'elevated', 'critical']))
    expect(new Set(plans.map((plan) => plan.anomalies.length))).toEqual(new Set([0, 1, 2]))
    expect(new Set(plans.map((plan) => plan.recon.length))).toEqual(new Set([0, 1]))
    expect(new Set(plans.map((plan) => plan.raid.length))).toEqual(new Set([1, 2, 3]))
    expect(new Set(plans.map((plan) => plan.raidFind.label))).toEqual(new Set(FINDS))
    expect(critical).toBeGreaterThan(0.08)
    expect(critical).toBeLessThan(0.2)
  })

  it('names the sky after the worst condition of the day', () => {
    const skies = new Map(plansOf('acc-1').map((plan) => [plan.weather.forecastSummary.split(' · ').at(-1), plan.weather]))

    expect([...skies.keys()].toSorted()).toEqual(['chaleur extrême', 'chaleur écrasante', 'ciel dégagé', 'rafales de sable'])
    expect(skies.get('rafales de sable')?.windKmh).toBeGreaterThanOrEqual(36)
    expect(skies.get('chaleur extrême')?.airTempC).toBe(46)
    expect(skies.get('ciel dégagé')?.airTempC).toBeLessThan(42)
  })
})

describe('morningMission', () => {
  it('starts the day from the plan with an empty pack and no danger', () => {
    const seed = seedOf('acc-1')
    const plan = planDay(seed, 9)
    const mission = morningMission(seed, 9, GAME_NOW)

    expect(mission.dayNumber).toBe(9)
    expect(mission.currentCard).toBe('health-check')
    expect(mission.weather).toEqual(plan.weather)
    expect(mission.requirements).toEqual(computePackRequirements('recon-3h', plan.weather))
    expect(mission.campSystems.filter((system) => system.status === 'anomaly').map((system) => system.id).toSorted()).toEqual(
      [...plan.anomalies].toSorted(),
    )
    expect(mission.campSystems.every((system) => system.status === 'anomaly' || system.actionLabel === 'Vérifier')).toBe(true)
    expect(mission.physicalItems.every((item) => !item.checked)).toBe(true)
    expect(mission).toMatchObject({ raidProgressPct: 0, activeAlert: null, events: [], updatedAt: GAME_NOW })
  })
})

describe('withRolePerk', () => {
  it('packs water and food each morning for the logistician only', () => {
    const mission = morningMission(seedOf('acc-1'), 1, GAME_NOW)
    const packed = withRolePerk(mission, 'logistician').physicalItems

    expect(packed.filter((item) => item.checked).map((item) => item.id)).toEqual(['water', 'food'])
    expect(withRolePerk(mission, 'explorer')).toBe(mission)
  })
})

describe('dayEvent', () => {
  it('writes a system line headed by the day', () => {
    expect(dayEvent(3, 7, 'réveil.', GAME_NOW)).toMatchObject({
      source: 'system', severity: 'info', timestamp: GAME_NOW, message: 'Jour 3/7 : réveil.',
    })
  })
})

describe('newRun', () => {
  it('opens day 1 of the mission from the account seed', () => {
    const run = startRun('explorer', 7, 'acc-1')
    const plan = planDay(seedOf('acc-1'), 1)

    expect(run).toMatchObject({
      version: 1, accountId: 'acc-1', seed: seedOf('acc-1'), role: 'explorer', day: 1, totalDays: 7, phase: 'cards',
      pending: [], incident: null, outcome: 'none', condition: { fatigue: 'fresh', hydration: 'good' },
      hqUsed: { resupply: false, helico: false },
      stats: { daysLived: 0, outingsDone: 0, discoveries: [], incidentsHandled: 0, evacuations: 0, points: 0 },
    })
    expect(run.mission.dayNumber).toBe(1)
    expect(run.mission.weather).toEqual(plan.weather)
    expect(run.mission.campSystems.filter((system) => system.status === 'anomaly').map((system) => system.id).toSorted()).toEqual(
      [...plan.anomalies].toSorted(),
    )
    expect(run.mission.physicalItems.some((item) => item.checked)).toBe(false)
    expect(run.mission.events.map((event) => event.message)).toEqual(['Jour 1/7 : arrivée au camp de base.'])
  })

  it('gives the logistician a head start on the pack', () => {
    expect(startRun('logistician').mission.physicalItems.map((item) => item.checked)).toEqual([true, true, false, false])
  })
})
