import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { triggerAlertFeedback } from '../namib-flow/feedback.ts'
import { publishWatchAlert } from './alerts/channel.ts'
import { detectWatchAlert } from './alerts/watch-alert.ts'
import { settleJourney } from './auto-advance.ts'
import {
  acknowledgeEnvHazard,
  closeJourneyStep,
  confirmAlive,
  resetJourney,
  selectExpeditionMode,
  setBreathing,
  startDrinking,
  startEating,
  toggleCampTask,
  togglePackItem,
  triggerBreach,
  triggerEnvHazard,
} from './simulation.ts'
import { openStep, tickJourney } from './journey.ts'
import { pulseStore } from './store.ts'
import type { BreachScenario, EnvHazard, ExpeditionMode, JourneyStepId, NamibPulseState } from './types.ts'

type PulseReducer = (state: NamibPulseState, nowIso: string) => NamibPulseState

export interface NamibPulseActions {
  readonly openStep: (stepId: JourneyStepId) => void
  readonly closeStep: () => void
  readonly toggleCamp: (id: string) => void
  readonly selectMode: (mode: ExpeditionMode) => void
  readonly togglePack: (id: string) => void
  readonly setBreathing: (active: boolean) => void
  readonly drink: () => void
  readonly eat: () => void
  readonly breach: (scenario: BreachScenario) => void
  /** A camp sensor (CH2019 snake detector, storm forecast) raises a hazard on the watch. */
  readonly hazard: (hazard: EnvHazard) => void
  readonly ackHazard: () => void
  readonly confirmAlive: () => void
  readonly reset: () => void
}

export interface NamibPulseHook {
  readonly state: NamibPulseState
  readonly actions: NamibPulseActions
}

/** Live NamibPulse X1 hook driving the 1 Hz sensor stream, cross-tab sync and the alerts sent to Star Command. */
export function useNamibPulse(
  options: { readonly audible?: boolean; readonly simulating?: boolean } = {},
): NamibPulseHook {
  const audible = options.audible ?? true
  const simulating = options.simulating ?? true
  const [state, setState] = useState<NamibPulseState>(() => pulseStore.load())
  const stateRef = useRef(state)

  const apply = useCallback((reducer: PulseReducer, simulated = false): void => {
    const nowIso = new Date().toISOString()
    const previous = stateRef.current
    const next = settleJourney(reducer(previous, nowIso), nowIso)
    stateRef.current = next
    setState(next)
    pulseStore.publish(next)
    const alert = detectWatchAlert(previous, next, simulated)
    if (alert) {
      publishWatchAlert(alert)
    }
  }, [])

  useEffect(
    () =>
      pulseStore.subscribe((remote) => {
        stateRef.current = remote
        setState(remote)
      }),
    [],
  )

  useEffect(() => {
    if (!simulating) {
      return undefined
    }
    const id = window.setInterval(() => apply(tickJourney), 1000)
    return () => window.clearInterval(id)
  }, [apply, simulating])

  const alertId = state.activeAlert?.id ?? null
  const sosDispatched = state.deadMan.sosDispatched
  const feedbackTone = state.feedback?.tone ?? null

  useEffect(() => {
    if (audible && (alertId || sosDispatched)) {
      triggerAlertFeedback('critical')
    }
  }, [audible, alertId, sosDispatched])

  useEffect(() => {
    if (audible && feedbackTone) {
      triggerAlertFeedback(feedbackTone === 'success' ? 'success' : 'warning')
    }
  }, [audible, feedbackTone])

  const actions = useMemo<NamibPulseActions>(
    () => ({
      openStep: (stepId) => apply((s, now) => openStep(s, stepId, now)),
      closeStep: () => apply(closeJourneyStep),
      toggleCamp: (id) => apply((s, now) => toggleCampTask(s, id, now)),
      selectMode: (mode) => apply((s, now) => selectExpeditionMode(s, mode, now)),
      togglePack: (id) => apply((s, now) => togglePackItem(s, id, now)),
      setBreathing: (active) => apply((s, now) => setBreathing(s, active, now)),
      drink: () => apply(startDrinking),
      eat: () => apply(startEating),
      breach: (scenario) => apply((s, now) => triggerBreach(s, scenario, now), true),
      hazard: (hazard) => apply((s, now) => triggerEnvHazard(s, hazard, now), true),
      ackHazard: () => apply(acknowledgeEnvHazard),
      confirmAlive: () => apply(confirmAlive),
      reset: () => apply((_s, now) => resetJourney(now)),
    }),
    [apply],
  )

  return { state, actions }
}
