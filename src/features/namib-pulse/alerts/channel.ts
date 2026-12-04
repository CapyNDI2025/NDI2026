import { ALERT_THRESHOLDS, type AlertMetric } from '../vitals.ts'

export const WATCH_ALERT_CHANNEL = 'namibpulse-alerts'

/** How many alerts the watch log, Star Command and the memory keep. */
const MAX_RECENT_ALERTS = 5
const RECENT_KEY = `${WATCH_ALERT_CHANNEL}:recent`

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

/** `alert` on top of `current`, newest first, without duplicates nor more than five alerts. */
export function keepLatestWatchAlerts(current: readonly WatchAlert[], alert: WatchAlert): readonly WatchAlert[] {
  return current.some((known) => known.id === alert.id) ? current : [alert, ...current].slice(0, MAX_RECENT_ALERTS)
}

/** Latest alerts published from this browser, so a Star Command opened afterwards still sees them. */
export function readRecentWatchAlerts(): readonly WatchAlert[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter(isWatchAlert) : []
  } catch (error) {
    console.warn('[watch-alerts] Recent alerts unreadable', error)
    return []
  }
}

function remember(alert: WatchAlert): void {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(keepLatestWatchAlerts(readRecentWatchAlerts(), alert)))
  } catch (error) {
    console.warn('[watch-alerts] Recent alerts not saved', error)
  }
}

/** Remembers an alert and sends it to every open tab, this one included. */
export function publishWatchAlert(alert: WatchAlert): void {
  remember(alert)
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
