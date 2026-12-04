import { ALERT_THRESHOLDS, type AlertMetric } from '../vitals.ts'

export const WATCH_ALERT_CHANNEL = 'namibpulse-alerts'

/** A threshold crossed on Léa's wrist, as Star Command receives it. */
export interface WatchAlert {
  readonly id: string
  readonly metric: AlertMetric
  readonly value: number
  readonly threshold: number
  readonly at: number
  readonly simulated: boolean
}

type WatchAlertListener = (alert: WatchAlert) => void

const FIELD_TYPES = { id: 'string', metric: 'string', value: 'number', threshold: 'number', at: 'number', simulated: 'boolean' } as const

/** Same-tab listeners, the in-memory fallback when the browser has no BroadcastChannel. */
const localListeners = new Set<WatchAlertListener>()

function hasBroadcastChannel(): boolean {
  return typeof BroadcastChannel === 'function'
}

function isWatchAlert(value: unknown): value is WatchAlert {
  if (!value || typeof value !== 'object') {
    return false
  }
  const rec = value as Record<string, unknown>
  return Object.entries(FIELD_TYPES).every(([key, type]) => typeof rec[key] === type) && Object.hasOwn(ALERT_THRESHOLDS, String(rec.metric))
}

/** Sends an alert to every open tab, this one included. */
export function publishWatchAlert(alert: WatchAlert): void {
  if (!hasBroadcastChannel()) {
    localListeners.forEach((listener) => listener(alert))
    return
  }
  const channel = new BroadcastChannel(WATCH_ALERT_CHANNEL)
  Reflect.apply(channel.postMessage, channel, [alert])
  channel.close()
}

/** Calls `listener` for every alert published from now on; returns the unsubscribe function. */
export function subscribeWatchAlerts(listener: WatchAlertListener): () => void {
  if (!hasBroadcastChannel()) {
    localListeners.add(listener)
    return () => {
      localListeners.delete(listener)
    }
  }
  const channel = new BroadcastChannel(WATCH_ALERT_CHANNEL)
  channel.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (isWatchAlert(event.data)) {
      listener(event.data)
    }
  })
  return () => channel.close()
}
