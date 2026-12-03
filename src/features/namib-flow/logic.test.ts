import { describe, expect, it } from 'vitest'
import { createInitialMissionState } from './defaults.ts'
import {
  advanceRaidStep,
  applyHealthUpdate,
  buildAlert,
  canValidateCurrentCard,
  computePackRequirements,
  computeVigilanceLevel,
  continueToNextCard,
  evaluateGoNoGo,
  getMascotGuidance,
  postponeExpedition,
  recordReactionTime,
  resolveCampSystem,
  restoreConnectedDevice,
  selectExpeditionProfile,
  togglePhysicalItem,
  validateCurrentCard,
} from './logic.ts'

const NOW = '2026-12-03T12:00:00.000Z'

describe('namib-flow core logic', () => {
  it('computes pack requirements with heat multiplier vs mild conditions', () => {
    const base = createInitialMissionState(NOW)
    expect(computePackRequirements('raid-4d', base.weather)).toEqual({
      waterLiters: 22.5,
      foodRations: 12,
      energyWh: 2000,
    })

    const mild = { ...base.weather, airTempC: 30, humidityPct: 35 }
    expect(computePackRequirements('recon-3h', mild)).toEqual({
      waterLiters: 2.5,
      foodRations: 1,
      energyWh: 120,
    })
  })

  it('evaluates GO/NO_GO across pack, battery, storm and heatstroke risk', () => {
    const base = createInitialMissionState(NOW)
    expect(evaluateGoNoGo(base).decision).toBe('NO_GO')

    const ready = { ...base, physicalItems: base.physicalItems.map((i) => ({ ...i, checked: true })) }
    expect(evaluateGoNoGo(ready)).toEqual({ decision: 'GO', reasons: [] })

    const stormState = { ...ready, weather: { ...ready.weather, stormImminent: true, risk: 'critical' as const } }
    expect(evaluateGoNoGo(stormState).decision).toBe('NO_GO')

    const lowBattery = {
      ...ready,
      connectedDevices: ready.connectedDevices.map((d) => (d.id === 'radio' ? { ...d, batteryPct: 12, status: 'anomaly' as const } : d)),
    }
    expect(evaluateGoNoGo(lowBattery).reasons[0]).toContain('Radio satellite')

    const heatRisk = applyHealthUpdate(ready, { fatigue: 'exhausted', hydration: 'low' }, NOW)
    expect(evaluateGoNoGo(heatRisk).decision).toBe('NO_GO')
    expect(heatRisk.activeAlert?.type).toBe('heatstroke')
  })

  it('computes vigilance levels for normal, fatigue and critical states', () => {
    const { health } = createInitialMissionState(NOW)
    expect(computeVigilanceLevel(health, 900, 0, false)).toBe('normal')
    expect(computeVigilanceLevel({ ...health, fatigue: 'exhausted' }, 900, 0, false)).toBe('fatigue')
    expect(computeVigilanceLevel(health, 5000, 0, false)).toBe('fatigue')
    expect(computeVigilanceLevel(health, 900, 25, false)).toBe('fatigue')
    expect(computeVigilanceLevel(health, 9500, 0, false)).toBe('critical')
    expect(computeVigilanceLevel(health, 900, 45, false)).toBe('critical')
    expect(computeVigilanceLevel(health, 900, 0, true)).toBe('critical')
  })

  it('returns adaptive mascot guidance for alerts, dead man, evacuation, go/no-go and anomalies', () => {
    const base = createInitialMissionState(NOW)
    expect(getMascotGuidance(base).mood).toBe('attentive')

    const allOk = resolveCampSystem(base, 'solar', NOW)
    expect(getMascotGuidance(allOk).mood).toBe('calm')

    const goNoGo = { ...allOk, currentCard: 'go-no-go' as const }
    expect(getMascotGuidance(goNoGo).mood).toBe('alert')

    const goReady = { ...goNoGo, physicalItems: goNoGo.physicalItems.map((i) => ({ ...i, checked: true })) }
    expect(getMascotGuidance(goReady).mood).toBe('calm')

    const evac = { ...allOk, evacuation: { active: true, destination: 'camp' as const, dispatchedAt: NOW } }
    expect(getMascotGuidance(evac).mood).toBe('alert')

    const snake = { ...allOk, activeAlert: buildAlert('snake', NOW) }
    expect(getMascotGuidance(snake).mood).toBe('alert')

    const deadMan = { ...allOk, deadMan: { active: true, secondsRemaining: 10, sosDispatched: false, triggeredReason: 'test' } }
    expect(getMascotGuidance(deadMan).message).toContain('conscient')
  })

  it('handles card validation blockers and progression through phases', () => {
    let state = createInitialMissionState(NOW)
    state = validateCurrentCard(state, NOW)
    expect(state.feedback?.tone).toBe('success')
    expect(state.health.confirmed).toBe(true)

    state = continueToNextCard(state, NOW)
    expect(state.currentCard).toBe('camp-maintenance')
    expect(validateCurrentCard(state, NOW).feedback?.tone).toBe('danger')

    state = resolveCampSystem(state, 'solar', NOW)
    expect(canValidateCurrentCard(state).ok).toBe(true)
    state = continueToNextCard(validateCurrentCard(state, NOW), NOW)
    expect(state.currentCard).toBe('expedition-select')

    state = selectExpeditionProfile(state, 'raid-4d', NOW)
    expect(state.requirements.waterLiters).toBe(22.5)
    state = continueToNextCard(validateCurrentCard(state, NOW), NOW)
    expect(state.currentCard).toBe('pack-check')

    expect(validateCurrentCard(state, NOW).feedback?.tone).toBe('danger')
    for (const item of state.physicalItems) {
      state = togglePhysicalItem(state, item.id, NOW)
    }
    state = {
      ...state,
      connectedDevices: state.connectedDevices.map((d) => (d.id === 'qrx16' ? { ...d, batteryPct: 12, status: 'anomaly' as const } : d)),
    }
    expect(validateCurrentCard(state, NOW).feedback?.tone).toBe('danger')
    state = restoreConnectedDevice(state, 'qrx16', NOW)
    state = continueToNextCard(validateCurrentCard(state, NOW), NOW)
    expect(state.currentCard).toBe('go-no-go')

    state = continueToNextCard(validateCurrentCard(state, NOW), NOW)
    expect(state.currentCard).toBe('raid-cockpit')
    expect(state.raidProgressPct).toBe(20)

    state = advanceRaidStep(state, NOW)
    expect(state.raidProgressPct).toBe(45)
    expect(state.gps.campDistanceKm).toBe(2.2)
  })

  it('blocks GO/NO-GO on storm, records reaction time and supports postponeExpedition', () => {
    const base = resolveCampSystem(createInitialMissionState(NOW), 'solar', NOW)
    const storm = { ...base, currentCard: 'go-no-go' as const, weather: { ...base.weather, stormImminent: true, risk: 'critical' as const } }
    expect(canValidateCurrentCard(storm).ok).toBe(false)

    const postponed = postponeExpedition(storm, NOW)
    expect(postponed.currentCard).toBe('health-check')
    expect(postponed.expeditionPostponed).toBe(true)

    const slow = recordReactionTime(postponed, 9500, NOW)
    expect(slow.vigilance).toBe('critical')
  })
})
