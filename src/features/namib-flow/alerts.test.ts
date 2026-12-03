import { describe, expect, it } from 'vitest'
import { createInitialMissionState } from './defaults.ts'
import {
  acknowledgeAlert,
  confirmExplorerAlive,
  injectAlert,
  injectCriticalBattery,
  startDeadManSwitch,
  tickDeadManSwitch,
  triggerEvacuation,
} from './alerts.ts'

const NOW = '2026-12-03T12:00:00.000Z'

describe('namib-flow alerts and dead man switch', () => {
  it('injects and acknowledges snake, storm and heatstroke alerts', () => {
    const base = createInitialMissionState(NOW)
    expect(acknowledgeAlert(base, NOW)).toBe(base)

    const snake = injectAlert(base, 'snake', NOW)
    expect(snake.activeAlert?.zoneOrDetail).toContain('secteur Est')
    expect(acknowledgeAlert(snake, NOW).activeAlert).toBeNull()

    const storm = injectAlert(base, 'storm', NOW)
    expect(storm.weather.stormImminent).toBe(true)
    const ackStorm = acknowledgeAlert(storm, NOW)
    expect(ackStorm.weather.stormImminent).toBe(false)
    expect(ackStorm.weather.risk).toBe('elevated')

    const heat = injectAlert(base, 'heatstroke', NOW)
    expect(heat.weather.airTempC).toBe(47)
  })

  it('injects critical battery on radio and qrx16 and triggers QrX16 evacuation', () => {
    const base = createInitialMissionState(NOW)
    const radioLow = injectCriticalBattery(base, 'radio', NOW)
    expect(radioLow.connectedDevices.find((d) => d.id === 'radio')?.batteryPct).toBe(12)

    const evacCamp = triggerEvacuation(base, 'camp', NOW)
    expect(evacCamp.evacuation.active).toBe(true)
    expect(evacCamp.evacuation.destination).toBe('camp')

    const evacHeli = triggerEvacuation(base, 'helipad', NOW)
    expect(evacHeli.evacuation.destination).toBe('helipad')
  })

  it('runs 15s Dead Man Switch countdown to SOS and clears on confirmation', () => {
    let state = createInitialMissionState(NOW)
    expect(tickDeadManSwitch(state, NOW)).toBe(state)

    state = startDeadManSwitch(state, NOW)
    expect(state.deadMan.secondsRemaining).toBe(15)
    expect(state.vigilance).toBe('critical')

    for (let i = 0; i < 15; i += 1) {
      state = tickDeadManSwitch(state, NOW)
    }
    expect(state.deadMan.secondsRemaining).toBe(0)
    expect(state.deadMan.sosDispatched).toBe(true)
    expect(state.events[0]?.message).toContain('SOS TRANSMIS AU QG')
    expect(tickDeadManSwitch(state, NOW)).toBe(state)

    const alive = confirmExplorerAlive(state, NOW)
    expect(alive.deadMan.active).toBe(false)
    expect(alive.vigilance).toBe('normal')
  })
})
