export type FeedbackTone = 'success' | 'warning' | 'critical'

interface ToneSpec {
  readonly frequencyHz: number
  readonly durationSec: number
  readonly vibratePattern: readonly number[]
}

const TONE_SPECS: Readonly<Record<FeedbackTone, ToneSpec>> = {
  success: { frequencyHz: 660, durationSec: 0.12, vibratePattern: [35] },
  warning: { frequencyHz: 440, durationSec: 0.18, vibratePattern: [90, 50, 90] },
  critical: { frequencyHz: 880, durationSec: 0.25, vibratePattern: [160, 70, 160, 70, 220] },
}

type AudioContextCtor = new () => AudioContext

function resolveAudioContext(): AudioContextCtor | null {
  if (typeof window === 'undefined') {
    return null
  }
  const win = window as unknown as {
    readonly AudioContext?: AudioContextCtor
    readonly webkitAudioContext?: AudioContextCtor
  }
  return win.AudioContext ?? win.webkitAudioContext ?? null
}

/** Triggers non-blocking audio beep and device vibration when supported by the browser. */
export function triggerAlertFeedback(level: FeedbackTone): boolean {
  const spec = TONE_SPECS[level]
  let triggered = false

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate([...spec.vibratePattern])
    triggered = true
  }

  const Ctor = resolveAudioContext()
  if (Ctor) {
    try {
      const ctx = new Ctor()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = level === 'critical' ? 'square' : 'sine'
      osc.frequency.value = spec.frequencyHz
      gain.gain.value = 0.06
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + spec.durationSec)
      triggered = true
    } catch (error) {
      console.warn('[namib-feedback] Web Audio playback skipped', error)
    }
  }

  return triggered
}
