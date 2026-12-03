import { createInitialPulseState } from './defaults.ts'
import type { NamibPulseState } from './types.ts'

export const PULSE_STORAGE_KEY = 'namib-pulse:state:v1'
export const PULSE_CHANNEL = 'namib-pulse-sync'

function isPulseState(value: unknown): value is NamibPulseState {
  if (!value || typeof value !== 'object') {
    return false
  }
  const rec = value as Record<string, unknown>
  return (
    typeof rec.dayNumber === 'number' &&
    typeof rec.tickCount === 'number' &&
    typeof rec.unlockedIndex === 'number' &&
    typeof rec.updatedAt === 'string' &&
    typeof rec.watch === 'object' &&
    rec.watch !== null &&
    Array.isArray(rec.events)
  )
}

/** Loads persisted NamibPulse X1 state or returns a fresh initial state. */
export function loadPulseState(): NamibPulseState {
  if (typeof window === 'undefined') {
    return createInitialPulseState()
  }
  try {
    const raw = window.localStorage.getItem(PULSE_STORAGE_KEY)
    if (!raw) {
      return createInitialPulseState()
    }
    const parsed: unknown = JSON.parse(raw)
    return isPulseState(parsed) ? parsed : createInitialPulseState()
  } catch (error) {
    console.warn('[namib-pulse] Failed to load state', error)
    return createInitialPulseState()
  }
}

/** Persists NamibPulse state to localStorage and broadcasts it across tabs. */
export function publishPulseState(state: NamibPulseState): void {
  if (typeof window === 'undefined') {
    return
  }
  try {
    window.localStorage.setItem(PULSE_STORAGE_KEY, JSON.stringify(state))
  } catch (error) {
    console.warn('[namib-pulse] Failed to save state', error)
  }
  if (typeof BroadcastChannel === 'function') {
    try {
      const channel = new BroadcastChannel(PULSE_CHANNEL)
      Reflect.apply(channel.postMessage, channel, [state])
      channel.close()
    } catch (error) {
      console.warn('[namib-pulse] BroadcastChannel failed', error)
    }
  }
}

/** Subscribes to live cross-tab watch updates via BroadcastChannel and storage events. */
export function subscribePulseSync(onState: (state: NamibPulseState) => void): () => void {
  if (typeof window === 'undefined') {
    return () => undefined
  }
  const onStorage = (event: StorageEvent): void => {
    if (event.key !== PULSE_STORAGE_KEY || !event.newValue) {
      return
    }
    try {
      const parsed: unknown = JSON.parse(event.newValue)
      if (isPulseState(parsed)) {
        onState(parsed)
      }
    } catch (error) {
      console.warn('[namib-pulse] Ignored bad storage payload', error)
    }
  }
  window.addEventListener('storage', onStorage)

  let channel: BroadcastChannel | null = null
  if (typeof BroadcastChannel === 'function') {
    channel = new BroadcastChannel(PULSE_CHANNEL)
    channel.addEventListener('message', (event: MessageEvent<unknown>) => {
      if (isPulseState(event.data)) {
        onState(event.data)
      }
    })
  }

  return () => {
    window.removeEventListener('storage', onStorage)
    channel?.close()
  }
}
