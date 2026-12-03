import { afterEach, describe, expect, it, vi } from 'vitest'
import { triggerAlertFeedback } from './feedback.ts'

function FailingAudioContext(): never {
  throw new Error('Blocked by autoplay policy')
}

describe('namib-flow feedback', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('returns false cleanly when neither vibrate nor AudioContext is available', () => {
    vi.stubGlobal('navigator', {})
    expect(triggerAlertFeedback('success')).toBe(false)
  })

  it('triggers vibration and Web Audio oscillator for critical and warning tones', () => {
    const vibrate = vi.fn<(pattern: number[]) => boolean>(() => true)
    vi.stubGlobal('navigator', { vibrate })

    const start = vi.fn<() => void>()
    const stop = vi.fn<(when?: number) => void>()
    const connect = vi.fn<() => void>()
    class MockAudioContext {
      currentTime = 1
      destination = {}
      createOscillator = () => ({ type: 'sine', frequency: { value: 0 }, connect, start, stop })
      createGain = () => ({ gain: { value: 0 }, connect })
    }
    vi.stubGlobal('AudioContext', MockAudioContext)

    expect(triggerAlertFeedback('critical')).toBe(true)
    expect(vibrate).toHaveBeenCalledWith([160, 70, 160, 70, 220])
    expect(start).toHaveBeenCalled()
    expect(stop).toHaveBeenCalledWith(1.25)

    expect(triggerAlertFeedback('warning')).toBe(true)
  })

  it('handles AudioContext construction failures without throwing', () => {
    vi.stubGlobal('navigator', {})
    vi.stubGlobal('AudioContext', FailingAudioContext)
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    expect(triggerAlertFeedback('success')).toBe(false)
  })
})
