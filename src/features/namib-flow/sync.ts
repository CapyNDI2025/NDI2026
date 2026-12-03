import { createInitialMissionState } from './defaults.ts'
import type { NamibMissionState } from './types.ts'

export const STORAGE_KEY = 'namib-flow:state:v1'
export const CHANNEL_NAME = 'namib-flow-sync'

function isValidMissionState(value: unknown): value is NamibMissionState {
  if (!value || typeof value !== 'object') {
    return false
  }
  const record = value as Record<string, unknown>
  return (
    typeof record.dayNumber === 'number' &&
    typeof record.currentCard === 'string' &&
    typeof record.updatedAt === 'string' &&
    Array.isArray(record.campSystems) &&
    Array.isArray(record.events)
  )
}

/** Loads the persisted mission state or falls back to a fresh initial state. */
export function loadMissionState(): NamibMissionState {
  if (typeof window === 'undefined') {
    return createInitialMissionState()
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return createInitialMissionState()
    }
    const parsed: unknown = JSON.parse(raw)
    return isValidMissionState(parsed) ? parsed : createInitialMissionState()
  } catch (error) {
    console.warn('[namib-sync] Failed to read persisted mission state', error)
    return createInitialMissionState()
  }
}

/** Persists mission state to localStorage and broadcasts it across open tabs. */
export function publishMissionState(state: NamibMissionState): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch (error) {
    console.warn('[namib-sync] Failed to persist mission state', error)
  }
  if (typeof BroadcastChannel === 'function') {
    try {
      const channel = new BroadcastChannel(CHANNEL_NAME)
      Reflect.apply(channel.postMessage, channel, [state])
      channel.close()
    } catch (error) {
      console.warn('[namib-sync] BroadcastChannel publish failed', error)
    }
  }
}

/** Subscribes to cross-tab mission updates via BroadcastChannel and storage events. */
export function subscribeMissionSync(onState: (state: NamibMissionState) => void): () => void {
  if (typeof window === 'undefined') {
    return () => undefined
  }
  const handleStorage = (event: StorageEvent): void => {
    if (event.key !== STORAGE_KEY || !event.newValue) {
      return
    }
    try {
      const parsed: unknown = JSON.parse(event.newValue)
      if (isValidMissionState(parsed)) {
        onState(parsed)
      }
    } catch (error) {
      console.warn('[namib-sync] Ignored invalid storage payload', error)
    }
  }
  window.addEventListener('storage', handleStorage)

  let channel: BroadcastChannel | null = null
  if (typeof BroadcastChannel === 'function') {
    channel = new BroadcastChannel(CHANNEL_NAME)
    channel.addEventListener('message', (event: MessageEvent<unknown>) => {
      if (isValidMissionState(event.data)) {
        onState(event.data)
      }
    })
  }

  return () => {
    window.removeEventListener('storage', handleStorage)
    channel?.close()
  }
}
