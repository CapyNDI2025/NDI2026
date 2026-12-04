import { afterEach, describe, expect, it, vi } from 'vitest'
import { WATCH_ALERT_CHANNEL, publishWatchAlert, subscribeWatchAlerts, type WatchAlert } from './channel.ts'

const ALERT: WatchAlert = { id: 'al-1', metric: 'bpm', value: 144, threshold: 130, at: 1_765_000_000_000, simulated: true }

describe('watch alert channel', () => {
  afterEach(() => vi.unstubAllGlobals())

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

    for (const message of [null, 'alerte', { ...ALERT, metric: 'ambientTempC' }, { ...ALERT, at: 'hier' }, ALERT]) {
      Reflect.apply(otherTab.postMessage, otherTab, [message])
    }

    await vi.waitFor(() => expect(listener).toHaveBeenCalledWith(ALERT))
    expect(listener).toHaveBeenCalledTimes(1)
    otherTab.close()
    unsubscribe()
  })
})
