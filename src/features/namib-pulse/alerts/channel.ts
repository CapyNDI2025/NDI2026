import { ALERT_THRESHOLDS, type AlertMetric } from '../vitals.ts'

export const WATCH_ALERT_CHANNEL = 'namibpulse-alerts'

/** How many alerts the watch log, Star Command and the memory keep. */
const MAX_RECENT_ALERTS = 5
const RECENT_KEY = `${WATCH_ALERT_CHANNEL}:recent`

interface WatchAlertBase {
  readonly id: string
  readonly at: number
  readonly simulated: boolean
}

/** A vital past its threshold on Léa's wrist. */
export interface ThresholdAlert extends WatchAlertBase {
  readonly metric: AlertMetric
  readonly value: number
  readonly threshold: number
}

/** Léa stopped moving: no threshold to quote, only the seconds left before the dead man's switch sends an SOS. */
export interface ImmobilityAlert extends WatchAlertBase {
  readonly metric: 'immobility'
  readonly countdownSec: number
}

/** An alert of Léa's watch as Star Command receives it, told apart by its `metric`. */
export type WatchAlert = ThresholdAlert | ImmobilityAlert

type WatchAlertListener = (alert: WatchAlert) => void

type FieldTypes = Readonly<Record<string, 'string' | 'number' | 'boolean'>>

const COMMON_FIELDS: FieldTypes = { id: 'string', metric: 'string', at: 'number', simulated: 'boolean' }
const THRESHOLD_FIELDS: FieldTypes = { value: 'number', threshold: 'number' }
const IMMOBILITY_FIELDS: FieldTypes = { countdownSec: 'number' }

/** Same-tab listeners, the in-memory fallback when the browser has no BroadcastChannel. */
const localListeners = new Set<WatchAlertListener>()

function hasBroadcastChannel(): boolean {
  return typeof BroadcastChannel === 'function'
}

function hasFields(rec: Readonly<Record<string, unknown>>, fields: FieldTypes): boolean {
  return Object.entries(fields).every(([key, type]) => typeof rec[key] === type)
}

function isWatchAlert(value: unknown): value is WatchAlert {
  if (!value || typeof value !== 'object') {
    return false
  }
  const rec = value as Record<string, unknown>
  if (!hasFields(rec, COMMON_FIELDS)) {
    return false
  }
  if (rec.metric === 'immobility') {
    return hasFields(rec, IMMOBILITY_FIELDS)
  }
  return Object.hasOwn(ALERT_THRESHOLDS, String(rec.metric)) && hasFields(rec, THRESHOLD_FIELDS)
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
