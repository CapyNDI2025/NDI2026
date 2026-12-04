import { afterEach, describe, expect, it, vi } from 'vitest'
import { WATCH_ALERT_CHANNEL, publishWatchAlert, readRecentWatchAlerts, subscribeWatchAlerts, type WatchAlert } from './channel.ts'

const ALERT: WatchAlert = { id: 'al-1', metric: 'bpm', value: 144, threshold: 130, at: 1_765_000_000_000, simulated: true }
const IMMOBILITY: WatchAlert = { id: 'immobility-1', metric: 'immobility', countdownSec: 15, at: 1_765_000_000_000, simulated: true }

describe('watch alert channel', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    window.localStorage.clear()
  })

  it('falls back to same-tab listeners when BroadcastChannel is missing', () => {
    vi.stubGlobal('BroadcastChannel', undefined)
    const listener = vi.fn<(alert: WatchAlert) => void>()
    const unsubscribe = subscribeWatchAlerts(listener)

    publishWatchAlert(ALERT)
    unsubscribe()
    publishWatchAlert({ ...ALERT, id: 'al-2' })

    expect(listener).toHaveBeenCalledTimes(1)
    expect(listener).toHaveBeenCalledWith(ALERT)
  })

  it('delivers published alerts to the other tabs through BroadcastChannel', async () => {
    const listener = vi.fn<(alert: WatchAlert) => void>()
    const unsubscribe = subscribeWatchAlerts(listener)

    publishWatchAlert(ALERT)

    await vi.waitFor(() => expect(listener).toHaveBeenCalledWith(ALERT))
    unsubscribe()
  })

  it('ignores whatever else travels on the channel', async () => {
    const listener = vi.fn<(alert: WatchAlert) => void>()
    const unsubscribe = subscribeWatchAlerts(listener)
    const otherTab = new BroadcastChannel(WATCH_ALERT_CHANNEL)

    const noise = [null, 'alerte', { ...ALERT, metric: 'ambientTempC' }, { ...ALERT, at: 'hier' }, { ...ALERT, threshold: '130' }, { ...IMMOBILITY, countdownSec: 'bientôt' }]
    for (const message of [...noise, ALERT, IMMOBILITY]) {
      Reflect.apply(otherTab.postMessage, otherTab, [message])
    }

    await vi.waitFor(() => expect(listener).toHaveBeenCalledWith(IMMOBILITY))
    expect(listener.mock.calls).toEqual([[ALERT], [IMMOBILITY]])
    otherTab.close()
    unsubscribe()
  })

  it('remembers the five latest alerts for a Star Command opened later', () => {
    vi.stubGlobal('BroadcastChannel', undefined)

    for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'f']) {
      publishWatchAlert({ ...ALERT, id })
    }

    expect(readRecentWatchAlerts().map((alert) => alert.id)).toEqual(['f', 'e', 'd', 'c', 'b'])
  })

  it('reads no alert from a damaged memory', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    window.localStorage.setItem('namibpulse-alerts:recent', JSON.stringify({ alerts: [ALERT] }))
    expect(readRecentWatchAlerts()).toEqual([])

    window.localStorage.setItem('namibpulse-alerts:recent', '[{"id"')
    expect(readRecentWatchAlerts()).toEqual([])
    expect(warn).toHaveBeenCalledOnce()
  })

  it('still delivers an alert the full memory cannot keep', () => {
    vi.stubGlobal('BroadcastChannel', undefined)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    const listener = vi.fn<(alert: WatchAlert) => void>()
    const unsubscribe = subscribeWatchAlerts(listener)

    publishWatchAlert(ALERT)

    expect(listener).toHaveBeenCalledWith(ALERT)
    expect(warn).toHaveBeenCalledOnce()
    unsubscribe()
  })
})
