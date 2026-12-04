import { describe, expect, it } from 'vitest'
import { stormHour, weatherAt } from '../environment/weather.ts'
import { createInitialPulseState } from './defaults.ts'
import {
  acknowledgeEnvHazard,
  canCompleteStep,
  closeJourneyStep,
  completeActiveStep,
  confirmAlive,
  getPulseMascot,
  openJourneyStep,
  resetJourney,
  selectExpeditionMode,
  setBreathing,
  startDrinking,
  startEating,
  tickWatchSimulation,
  toggleCampTask,
  togglePackItem,
  triggerBreach,
  triggerEnvHazard,
} from './simulation.ts'
import type { NamibPulseState, WatchTelemetry } from './types.ts'
import { ALERT_THRESHOLDS } from './vitals.ts'

const NOW = '2026-12-03T12:00:00.000Z'

function withWatch(vitals: Partial<WatchTelemetry>, state: NamibPulseState = createInitialPulseState(NOW)): NamibPulseState {
  return { ...state, watch: { ...state.watch, ...vitals } }
}

function tickTimes(state: NamibPulseState, ticks: number): readonly NamibPulseState[] {
  const series: NamibPulseState[] = []
  let current = state
  for (let i = 0; i < ticks; i += 1) {
    current = tickWatchSimulation(current, NOW)
    series.push(current)
  }
  return series
}

describe('namib-pulse 1Hz simulation', () => {
  it('evolves watch metrics smoothly and triggers + clears breathing stress lock', () => {
    let state = createInitialPulseState(NOW)
    state = tickWatchSimulation(state, NOW)
    expect(state.tickCount).toBe(1)
    expect(state.watch.hydrationPct).toBeLessThan(78)

    state = openJourneyStep(state, 'dune-stress', NOW)
    expect(state.watch.bpm).toBe(142)
    expect(state.activeAlert?.kind).toBe('stress')
    expect(canCompleteStep(state).ok).toBe(false)

    state = setBreathing(state, true, NOW)
    for (let i = 0; i < 8; i += 1) {
      state = tickWatchSimulation(state, NOW)
    }
    expect(state.watch.bpm).toBeLessThan(100)
    expect(state.activeAlert).toBeNull()
    expect(canCompleteStep(state).ok).toBe(true)
  })

  it('recovers thirst and hunger progressively via drinking and eating', () => {
    let state = openJourneyStep(createInitialPulseState(NOW), 'thirst-hunger', NOW)
    expect(state.watch.hydrationPct).toBe(24)
    expect(state.watch.energyPct).toBe(22)
    expect(completeActiveStep(state, NOW).feedback?.tone).toBe('danger')

    state = startDrinking(state, NOW)
    state = startEating(state, NOW)
    for (let i = 0; i < 4; i += 1) {
      state = tickWatchSimulation(state, NOW)
    }
    expect(state.watch.hydrationPct).toBeGreaterThanOrEqual(50)
    expect(state.watch.energyPct).toBeGreaterThanOrEqual(45)
    expect(state.stats.waterConsumedMl).toBe(500)
    expect(canCompleteStep(state).ok).toBe(true)
  })

  it('supports camp/pack checklists, step unlocking and return to S-path', () => {
    let state = openJourneyStep(createInitialPulseState(NOW), 'camp-check', NOW)
    expect(completeActiveStep(state, NOW).feedback?.tone).toBe('danger')

    for (const task of state.campTasks) {
      state = toggleCampTask(state, task.id, NOW)
    }
    state = completeActiveStep(state, NOW)
    expect(state.feedback?.tone).toBe('success')
    expect(state.unlockedIndex).toBe(1)
    state = closeJourneyStep(state, NOW)
    expect(state.activeStep).toBeNull()

    state = openJourneyStep(state, 'pack-prep', NOW)
    state = selectExpeditionMode(state, 'raid-4d', NOW)
    expect(completeActiveStep(state, NOW).feedback?.tone).toBe('danger')
    for (const item of state.packItems) {
      state = togglePackItem(state, item.id, NOW)
    }
    expect(completeActiveStep(state, NOW).feedback?.detail).toBe('Sac trop lourd : retirez le superflu.')
    state = togglePackItem(togglePackItem(state, 'chair', NOW), 'drone', NOW)
    state = completeActiveStep(state, NOW)
    expect(state.unlockedIndex).toBe(2)
    expect(closeJourneyStep(state, NOW).activeStep).toBeNull()
  })

  it('triggers all 4 threshold breaches, env hazards, dead man countdown and mascot mood', () => {
    let state = createInitialPulseState(NOW)
    expect(getPulseMascot(state).mood).toBe('calm')

    expect(triggerBreach(state, 'stress', NOW).activeAlert?.kind).toBe('stress')
    expect(triggerBreach(state, 'thirst', NOW).activeAlert?.kind).toBe('thirst')
    expect(triggerBreach(state, 'hunger', NOW).activeAlert?.kind).toBe('hunger')

    state = triggerBreach(state, 'immobility', NOW)
    expect(getPulseMascot(state).mood).toBe('alert')
    for (let i = 0; i < 15; i += 1) {
      state = tickWatchSimulation(state, NOW)
    }
    expect(state.deadMan.sosDispatched).toBe(true)
    state = confirmAlive(state, NOW)
    expect(state.deadMan.active).toBe(false)

    state = triggerEnvHazard(state, 'storm', NOW)
    expect(state.envHazard).toBe('storm')
    expect(tickWatchSimulation(state, NOW).activeAlert?.kind).toBe('storm')
    state = acknowledgeEnvHazard(state, NOW)
    expect(state.envHazard).toBeNull()

    expect(resetJourney(NOW).tickCount).toBe(0)
  })
})

describe('journey wording and effort', () => {
  it('logs the step title, celebrates the finished raid and calms down outside effort steps', () => {
    const camp = openJourneyStep(createInitialPulseState(NOW), 'camp-check', NOW)
    const done = completeActiveStep({ ...camp, campTasks: camp.campTasks.map((t) => ({ ...t, checked: true })) }, NOW)
    expect(done.events[0]?.message).toBe('Étape validée : Camp.')

    const finished = { ...createInitialPulseState(NOW), unlockedIndex: 6 }
    expect(getPulseMascot(finished).message).toBe('Raid terminé, bravo !')

    const atHelipad = { ...openJourneyStep(finished, 'helipad-finish', NOW), watch: { ...finished.watch, bpm: 100 } }
    expect(tickWatchSimulation(atHelipad, NOW).watch.bpm).toBeLessThan(100)
  })
})

describe('shared alert thresholds', () => {
  it.each([
    ['stress', { bpm: ALERT_THRESHOLDS.bpm + 1 }, `Pouls critique (> ${ALERT_THRESHOLDS.bpm} BPM)`],
    ['thirst', { hydrationPct: ALERT_THRESHOLDS.hydrationPct }, `Hydratation critique (< ${ALERT_THRESHOLDS.hydrationPct} %)`],
    ['hunger', { energyPct: ALERT_THRESHOLDS.energyPct }, `Énergie critique (< ${ALERT_THRESHOLDS.energyPct} %)`],
  ] as const)('raises the %s alert as soon as the sensor crosses the threshold of vitals.ts', (kind, vitals, title) => {
    const next = tickWatchSimulation(withWatch(vitals), NOW)

    expect(next.activeAlert).toMatchObject({ kind, title })
  })

  it('keeps a racing pulse above the alert threshold until Léa breathes', () => {
    const racing = triggerBreach(createInitialPulseState(NOW), 'stress', NOW)

    expect(tickTimes(racing, 30).every((s) => s.watch.bpm > ALERT_THRESHOLDS.bpm && s.activeAlert?.kind === 'stress')).toBe(true)
  })

  it('clears the hunger alert once a ration brings the energy back', () => {
    const hungry = startEating(triggerBreach(createInitialPulseState(NOW), 'hunger', NOW), NOW)
    const fed = tickTimes(hungry, 4).at(-1)

    expect(fed?.activeAlert).toBeNull()
    expect(fed?.events[0]?.message).toBe('Constante revenue dans le vert.')
  })
})

describe('remaining journey branches', () => {
  it('holds a calm pulse around 76 BPM during guided breathing', () => {
    const bpm = tickWatchSimulation(setBreathing(createInitialPulseState(NOW), true, NOW), NOW).watch.bpm

    expect(Math.abs(bpm - 76)).toBeLessThanOrEqual(2)
  })

  it('warns about the CH2019 snake', () => {
    expect(triggerEnvHazard(createInitialPulseState(NOW), 'snake', NOW).activeAlert?.title).toBe('Vipère détectée (CH2019)')
  })

  it('validates without a goal when no step is open, and adds no distance at the helipad', () => {
    const calm = createInitialPulseState(NOW)
    expect(canCompleteStep(calm)).toEqual({ ok: true, blocker: null })
    expect(completeActiveStep(calm, NOW).events[0]?.message).toBe('Étape validée : étape.')

    const helipad = openJourneyStep({ ...calm, unlockedIndex: 5 }, 'helipad-finish', NOW)
    expect(completeActiveStep(helipad, NOW).stats.distanceKm).toBe(0)
  })

  it.each([
    ['a quick pulse', { bpm: 115 }],
    ['a low water gauge', { hydrationPct: 35 }],
  ])('makes QrX16 attentive on %s', (_label, vitals) => {
    expect(getPulseMascot(withWatch(vitals))).toEqual({ mood: 'attentive', message: 'Surveille tes jauges sur la NamibPulse X1.' })
  })

  it('tells Léa what to do while an alert is active', () => {
    expect(getPulseMascot(triggerBreach(createInitialPulseState(NOW), 'thirst', NOW)).message).toBe(
      'Buvez 500 ml immédiatement pour remonter dans le vert.',
    )
  })
})

function pulse(series: readonly NamibPulseState[]): readonly number[] {
  return series.map((s) => s.watch.bpm)
}

describe('credible sensor signals', () => {
  it('replays exactly the same series from the same state, the seed being fixed', () => {
    const calm = createInitialPulseState(NOW)

    expect(tickTimes(calm, 300).map((s) => s.watch)).toEqual(tickTimes(calm, 300).map((s) => s.watch))
  })

  it('lets the resting pulse wander between 65 and 85 BPM, never more than 3 beats in a second', () => {
    const rest = pulse(tickTimes(createInitialPulseState(NOW), 3000))
    const jumps = rest.slice(1).map((bpm, index) => Math.abs(bpm - (rest[index] ?? bpm)))

    expect(Math.min(...rest)).toBeGreaterThanOrEqual(65)
    expect(Math.max(...rest)).toBeLessThanOrEqual(85)
    expect(new Set(rest).size).toBeGreaterThanOrEqual(5)
    expect(Math.max(...jumps)).toBeLessThanOrEqual(3)
  })

  it('never raises a stress alert from effort alone', () => {
    const effort = tickTimes(openJourneyStep(createInitialPulseState(NOW), 'desert-nav', NOW), 3000)

    expect(Math.max(...pulse(effort))).toBeLessThanOrEqual(ALERT_THRESHOLDS.bpm)
    expect(effort.some((s) => s.activeAlert?.kind === 'stress')).toBe(false)
  })

  it('reads the air of the Namibian hour: cool before dawn, scorching after lunch', () => {
    const calm = createInitialPulseState(NOW)

    expect(tickWatchSimulation(calm, '2026-12-04T03:00:00.000Z').watch.ambientTempC).toBeLessThanOrEqual(25)
    expect(tickWatchSimulation(calm, NOW).watch.ambientTempC).toBeGreaterThanOrEqual(44)
  })

  /** Night, peak of the afternoon, storm hour, and both sides of an hour change. */
  it.each([
    '2026-12-04T03:00:00.000Z',
    '2026-12-04T13:00:00.000Z',
    `2026-12-04T${String(stormHour(47) - 2).padStart(2, '0')}:20:00.000Z`,
    '2026-12-04T13:59:59.000Z',
    '2026-12-04T14:00:00.000Z',
  ])('shows on the watch the same air as the camp station at %s', (nowIso) => {
    const initial = createInitialPulseState(nowIso)
    const ticked = tickWatchSimulation(initial, nowIso)

    for (const state of [initial, ticked]) {
      expect(state.watch.ambientTempC).toBe(weatherAt(Date.parse(state.updatedAt), state.dayNumber).airC)
    }
  })
})
