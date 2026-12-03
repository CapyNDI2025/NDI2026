import { describe, expect, it } from 'vitest'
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

const NOW = '2026-12-03T12:00:00.000Z'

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
