/** Petit moteur Web Audio : aucun fichier audio, les notes sont synthétisées. */
import type { Cue } from './cues.ts'

export type AudioContextLike = Pick<
  AudioContext,
  'createGain' | 'createOscillator' | 'currentTime' | 'destination' | 'resume' | 'state'
>

export interface AudioEngine {
  /** À appeler dans un geste utilisateur : crée le contexte et le sort de l'état suspendu (politique d'autoplay). */
  readonly unlock: () => void
  readonly play: (cue: Cue) => void
}

const PEAK_GAIN = 0.08
const SILENT_GAIN = 0.0001
const ATTACK_SEC = 0.01

type AudioContextCtor = new () => AudioContext

export function browserContext(): AudioContextLike | null {
  const win = window as unknown as {
    readonly AudioContext?: AudioContextCtor
    readonly webkitAudioContext?: AudioContextCtor
  }
  const Ctor = win.AudioContext ?? win.webkitAudioContext
  return Ctor ? new Ctor() : null
}

function playNote(ctx: AudioContextLike, wave: OscillatorType, note: Cue['notes'][number]): void {
  const start = ctx.currentTime + note.startSec
  const end = start + note.durationSec
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = wave
  osc.frequency.value = note.frequencyHz
  gain.gain.setValueAtTime(SILENT_GAIN, start)
  gain.gain.linearRampToValueAtTime(PEAK_GAIN, start + ATTACK_SEC)
  gain.gain.exponentialRampToValueAtTime(SILENT_GAIN, end)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(start)
  osc.stop(end)
}

/** Le contexte est créé à la première demande, jamais au chargement de la page. */
export function createAudioEngine(createContext: () => AudioContextLike | null = browserContext): AudioEngine {
  let context: AudioContextLike | null = null
  const ready = (): AudioContextLike | null => {
    context ??= createContext()
    if (context?.state === 'suspended') {
      context.resume().catch((error: unknown) => console.warn('[sons] reprise du contexte audio refusée', error))
    }
    return context
  }
  return {
    unlock: () => {
      ready()
    },
    play: (cue) => {
      const ctx = ready()
      if (ctx !== null) {
        cue.notes.forEach((note) => playNote(ctx, cue.wave, note))
      }
    },
  }
}

/** Vibration courte si l'appareil la propose et que l'utilisateur ne demande pas moins de mouvement. */
export function vibrate(pattern: readonly number[], reducedMotion: boolean): boolean {
  if (reducedMotion || typeof navigator.vibrate !== 'function') {
    return false
  }
  return navigator.vibrate([...pattern])
}
