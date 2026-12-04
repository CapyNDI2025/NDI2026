import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeAudioContext as fakeContext } from '../../../test/fake-audio.ts'
import { browserContext, createAudioEngine, vibrate } from './audio.ts'
import type { AudioContextLike } from './audio.ts'
import { CUES } from './cues.ts'

describe('createAudioEngine', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('creates no context until asked', () => {
    const create = vi.fn<() => AudioContextLike | null>(() => fakeContext().ctx)
    createAudioEngine(create)
    expect(create).not.toHaveBeenCalled()
  })

  it('synthesizes one scheduled oscillator per note, from the context clock', () => {
    const { ctx, oscillators } = fakeContext()
    createAudioEngine(() => ctx).play(CUES.activation)

    expect(oscillators.map((osc) => osc.frequency.value)).toEqual(CUES.activation.notes.map((item) => item.frequencyHz))
    expect(oscillators[0]?.type).toBe('sine')
    expect(oscillators[1]?.start).toHaveBeenCalledWith(10.12)
    expect(oscillators[2]?.stop).toHaveBeenCalledWith(10.24 + 0.3)
  })

  it('reuses the same context and resumes it when the autoplay policy suspended it', () => {
    const create = vi.fn<() => AudioContextLike | null>(() => fakeContext('suspended').ctx)
    const engine = createAudioEngine(create)
    engine.unlock()
    engine.play(CUES.reject)

    expect(create).toHaveBeenCalledOnce()
    const made = create.mock.results[0]?.value as AudioContextLike
    expect(made.resume).toHaveBeenCalledTimes(2)
  })

  it('warns when the context refuses to resume', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    createAudioEngine(() => fakeContext('suspended', () => Promise.reject(new Error('refus'))).ctx).unlock()
    await vi.waitFor(() => expect(warn).toHaveBeenCalled())
  })

  it('stays silent when Web Audio is unavailable', () => {
    const engine = createAudioEngine(() => null)
    expect(() => {
      engine.unlock()
      engine.play(CUES.pause)
    }).not.toThrow()
  })
})

describe('browserContext', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('builds the standard or the prefixed context, or nothing', () => {
    expect(browserContext()).toBeNull()
    const standard = vi.fn<() => void>()
    vi.stubGlobal('AudioContext', standard)
    expect(browserContext()).toBeInstanceOf(standard)
    vi.stubGlobal('AudioContext', undefined)
    const prefixed = vi.fn<() => void>()
    vi.stubGlobal('webkitAudioContext', prefixed)
    expect(browserContext()).toBeInstanceOf(prefixed)
  })
})

describe('vibrate', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('vibrates with a copy of the pattern when supported', () => {
    const spy = vi.fn<(pattern: number[]) => boolean>(() => true)
    vi.stubGlobal('navigator', { vibrate: spy })
    expect(vibrate(CUES.reject.vibration, false)).toBe(true)
    expect(spy).toHaveBeenCalledWith([...CUES.reject.vibration])
  })

  it('does nothing under reduced motion or without support', () => {
    const spy = vi.fn<(pattern: number[]) => boolean>(() => true)
    vi.stubGlobal('navigator', { vibrate: spy })
    expect(vibrate([10], true)).toBe(false)
    expect(spy).not.toHaveBeenCalled()
    vi.stubGlobal('navigator', {})
    expect(vibrate([10], false)).toBe(false)
  })
})
