import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createInitialMissionState } from './defaults.ts'
import { acknowledgeAlert, confirmExplorerAlive, injectAlert, injectCriticalBattery, startDeadManSwitch, tickDeadManSwitch, triggerEvacuation } from './alerts.ts'
import { triggerAlertFeedback } from './feedback.ts'
import {
  advanceRaidStep,
  applyHealthUpdate,
  continueToNextCard,
  postponeExpedition,
  recordReactionTime,
  resolveCampSystem,
  restoreConnectedDevice,
  selectExpeditionProfile,
  togglePhysicalItem,
  validateCurrentCard,
} from './logic.ts'
import { loadMissionState, publishMissionState, subscribeMissionSync } from './sync.ts'
import type { AlertType, EvacuationDestination, ExpeditionProfileId, HealthSnapshot, NamibMissionState } from './types.ts'

const IMMOBILITY_LIMIT_MS = 45_000

type Reducer = (state: NamibMissionState, nowIso: string) => NamibMissionState

export interface NamibMissionActions {
  readonly updateHealth: (patch: Partial<HealthSnapshot>) => void
  readonly resolveCamp: (systemId: string) => void
  readonly selectProfile: (profileId: ExpeditionProfileId) => void
  readonly toggleItem: (itemId: string) => void
  readonly restoreDevice: (deviceId: 'smartphone' | 'radio' | 'qrx16') => void
  readonly validate: () => void
  readonly dismissFeedback: () => void
  readonly next: () => void
  readonly postpone: () => void
  readonly advanceRaid: () => void
  readonly evacuate: (destination: EvacuationDestination) => void
  readonly acknowledge: () => void
  readonly confirmAlive: () => void
  readonly injectAlert: (alertType: AlertType) => void
  readonly injectBattery: (deviceId: 'radio' | 'qrx16') => void
  readonly simulateImmobility: () => void
  readonly reset: () => void
}

export interface NamibMission {
  readonly state: NamibMissionState
  readonly actions: NamibMissionActions
}

/** Shared mission store: cross-tab sync, passive vigilance monitoring and Dead Man's Switch. */
export function useNamibMission(
  options: { readonly audible?: boolean; readonly autoDeadMan?: boolean } = {},
): NamibMission {
  const audible = options.audible ?? true
  const autoDeadMan = options.autoDeadMan ?? false
  const [state, setState] = useState<NamibMissionState>(loadMissionState)
  const stateRef = useRef(state)
  const cardShownAtRef = useRef(0)
  const lastMotionAtRef = useRef(0)
  const motionSupportedRef = useRef(false)

  const apply = useCallback((reducer: Reducer): void => {
    const next = reducer(stateRef.current, new Date().toISOString())
    if (next.currentCard !== stateRef.current.currentCard) {
      cardShownAtRef.current = Date.now()
    }
    stateRef.current = next
    setState(next)
    publishMissionState(next)
  }, [])

  useEffect(
    () =>
      subscribeMissionSync((remote) => {
        cardShownAtRef.current = Date.now()
        stateRef.current = remote
        setState(remote)
      }),
    [],
  )

  useEffect(() => {
    cardShownAtRef.current = Date.now()
    lastMotionAtRef.current = Date.now()
    const onMotion = (): void => {
      motionSupportedRef.current = true
      lastMotionAtRef.current = Date.now()
    }
    window.addEventListener('devicemotion', onMotion)
    return () => window.removeEventListener('devicemotion', onMotion)
  }, [])

  useEffect(() => {
    const id = window.setInterval(() => {
      const current = stateRef.current
      if (current.deadMan.active) {
        if (!current.deadMan.sosDispatched) {
          apply(tickDeadManSwitch)
        }
        return
      }
      const idle = Date.now() - lastMotionAtRef.current
      if (autoDeadMan && motionSupportedRef.current && idle >= IMMOBILITY_LIMIT_MS) {
        apply((s, now) => startDeadManSwitch(s, now, 'Aucun mouvement détecté par le téléphone'))
      }
    }, 1000)
    return () => window.clearInterval(id)
  }, [apply, autoDeadMan])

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

  const actions = useMemo<NamibMissionActions>(
    () => ({
      updateHealth: (patch) => apply((s, now) => applyHealthUpdate(s, patch, now)),
      resolveCamp: (id) => apply((s, now) => resolveCampSystem(s, id, now)),
      selectProfile: (id) => apply((s, now) => selectExpeditionProfile(s, id, now)),
      toggleItem: (id) => apply((s, now) => togglePhysicalItem(s, id, now)),
      restoreDevice: (id) => apply((s, now) => restoreConnectedDevice(s, id, now)),
      validate: () => {
        const reaction = Date.now() - cardShownAtRef.current
        apply((s, now) => validateCurrentCard(recordReactionTime(s, reaction, now), now))
      },
      dismissFeedback: () => apply((s, now) => ({ ...s, feedback: null, updatedAt: now })),
      next: () => apply(continueToNextCard),
      postpone: () => apply(postponeExpedition),
      advanceRaid: () => apply(advanceRaidStep),
      evacuate: (destination) => apply((s, now) => triggerEvacuation(s, destination, now)),
      acknowledge: () => apply(acknowledgeAlert),
      confirmAlive: () => {
        lastMotionAtRef.current = Date.now()
        apply(confirmExplorerAlive)
      },
      injectAlert: (type) => apply((s, now) => injectAlert(s, type, now)),
      injectBattery: (id) => apply((s, now) => injectCriticalBattery(s, id, now)),
      simulateImmobility: () => apply((s, now) => startDeadManSwitch(s, now, 'Immobilisation simulée depuis Star Command')),
      reset: () => apply((_s, now) => createInitialMissionState(now)),
    }),
    [apply],
  )

  return { state, actions }
}
