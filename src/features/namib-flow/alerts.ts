import { appendMissionEvent, buildAlert, computePackRequirements, computeVigilanceLevel } from './logic.ts'
import type { AlertType, EvacuationDestination, NamibMissionState } from './types.ts'

/** Triggers autonomous QrX16 recall/evacuation to camp or helipad. */
export function triggerEvacuation(
  state: NamibMissionState,
  destination: EvacuationDestination,
  nowIso: string,
): NamibMissionState {
  const label = destination === 'camp' ? 'Camp de base' : 'Hélisurface'
  return {
    ...state,
    evacuation: { active: true, destination, dispatchedAt: nowIso },
    events: appendMissionEvent(
      state.events,
      'explorer',
      'critical',
      `Évacuation QrX16 déclenchée vers ${label} (${state.gps.latitude}, ${state.gps.longitude}).`,
      nowIso,
    ),
    updatedAt: nowIso,
  }
}

/** Injects a critical blocking alert (snake, storm or heatstroke). */
export function injectAlert(state: NamibMissionState, alertType: AlertType, nowIso: string): NamibMissionState {
  const alert = buildAlert(alertType, nowIso)
  const weather =
    alertType === 'storm'
      ? { ...state.weather, windKmh: 68, risk: 'critical' as const, stormImminent: true, forecastSummary: 'ORAGE ACTIF : rafales 68 km/h · abri immédiat' }
      : alertType === 'heatstroke'
        ? { ...state.weather, airTempC: 47, groundTempC: 71, humidityPct: 9, risk: 'critical' as const }
        : state.weather
  return {
    ...state,
    weather,
    requirements: computePackRequirements(state.expeditionProfile, weather),
    activeAlert: alert,
    events: appendMissionEvent(state.events, 'hq', 'critical', `Alerte déclenchée : ${alert.title}.`, nowIso),
    updatedAt: nowIso,
  }
}

/** Acknowledges active alert and restores safe progression. */
export function acknowledgeAlert(state: NamibMissionState, nowIso: string): NamibMissionState {
  if (!state.activeAlert) {
    return state
  }
  const weather =
    state.activeAlert.type === 'storm'
      ? { ...state.weather, stormImminent: false, risk: 'elevated' as const }
      : state.weather
  return {
    ...state,
    weather,
    activeAlert: null,
    events: appendMissionEvent(state.events, 'explorer', 'success', `Alerte acquittée : ${state.activeAlert.title}.`, nowIso),
    updatedAt: nowIso,
  }
}

/** Simulates critical battery (12%) on radio or QrX16 for HQ demo testing. */
export function injectCriticalBattery(
  state: NamibMissionState,
  deviceId: 'radio' | 'qrx16',
  nowIso: string,
): NamibMissionState {
  const connectedDevices = state.connectedDevices.map((d) =>
    d.id === deviceId ? { ...d, batteryPct: 12, status: 'anomaly' as const } : d,
  )
  return {
    ...state,
    connectedDevices,
    events: appendMissionEvent(state.events, 'hq', 'critical', `Batterie critique injectée sur ${deviceId} (12 %).`, nowIso),
    updatedAt: nowIso,
  }
}

/** Starts the 15s Dead Man's Switch countdown and escalates vigilance to critical. */
export function startDeadManSwitch(
  state: NamibMissionState,
  nowIso: string,
  reason = 'Immobilité prolongée détectée',
): NamibMissionState {
  return {
    ...state,
    vigilance: 'critical',
    immobileSeconds: 45,
    deadMan: { active: true, secondsRemaining: 15, sosDispatched: false, triggeredReason: reason },
    events: appendMissionEvent(state.events, 'system', 'critical', `Dead Man's Switch activé : ${reason}.`, nowIso),
    updatedAt: nowIso,
  }
}

/** Ticks the Dead Man's Switch by 1 second and dispatches SOS to HQ at 0. */
export function tickDeadManSwitch(state: NamibMissionState, nowIso: string): NamibMissionState {
  if (!state.deadMan.active || state.deadMan.sosDispatched) {
    return state
  }
  const nextSeconds = Math.max(0, state.deadMan.secondsRemaining - 1)
  const sosDispatched = nextSeconds === 0
  return {
    ...state,
    deadMan: { ...state.deadMan, secondsRemaining: nextSeconds, sosDispatched },
    events: sosDispatched
      ? appendMissionEvent(
          state.events,
          'system',
          'critical',
          `SOS TRANSMIS AU QG — Aucune réponse (${state.gps.latitude}, ${state.gps.longitude}).`,
          nowIso,
        )
      : state.events,
    updatedAt: nowIso,
  }
}

/** Confirms explorer is conscious and clears the Dead Man's Switch. */
export function confirmExplorerAlive(state: NamibMissionState, nowIso: string): NamibMissionState {
  const vigilance = computeVigilanceLevel(state.health, 1200, 0, false)
  return {
    ...state,
    vigilance,
    lastReactionMs: 1200,
    immobileSeconds: 0,
    deadMan: { active: false, secondsRemaining: 15, sosDispatched: false, triggeredReason: null },
    events: appendMissionEvent(state.events, 'explorer', 'success', 'Explorateur confirmé conscient · Dead Man’s Switch annulé.', nowIso),
    updatedAt: nowIso,
  }
}
