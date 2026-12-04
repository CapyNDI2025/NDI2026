import { seededRandom } from '../account-lifecycle/card-pattern.ts'
import { AIR_PEAK_C, weatherAt } from '../environment/weather.ts'

/** Seed of Léa's NamibPulse X1: the same seed always replays the same sensor series. */
export const WATCH_SEED = 0x4e505831

/** Increment of mulberry32: its n-th draw only depends on `seed + n × MULBERRY_STEP`. */
const MULBERRY_STEP = 0x6d2b79f5

/** Independent noise streams drawn from the same seed. */
const STREAM = { pulseDrift: 1, pulseJitter: 2 } as const

/** Draw n° `index` of the mulberry32 series of `seed`, in [-1, 1): random access, so a pure reducer can replay any tick. */
export function noiseAt(seed: number, index: number): number {
  return seededRandom((seed + Math.imul(index, MULBERRY_STEP)) >>> 0)() * 2 - 1
}

/** Slow noise in [-1, 1): one random knot every `period` ticks, eased in between, for drifts rather than jumps. */
export function smoothNoise(seed: number, index: number, period: number): number {
  const knot = Math.floor(index / period)
  const t = index / period - knot
  const from = noiseAt(seed, knot)
  return from + (noiseAt(seed, knot + 1) - from) * t * t * (3 - 2 * t)
}

/**
 * What the pulse adds to its trend at second `tick`, in BPM and never beyond ±1.5: breathing every 4 s (sinus
 * arrhythmia), a slow nervous drift and the jitter of the optical sensor. Small on purpose, because the
 * simulation feeds it back into the next second.
 */
export function pulseVariability(tick: number, seed = WATCH_SEED): number {
  const breathing = Math.sin((tick * Math.PI) / 2)
  const drift = smoothNoise(seed + STREAM.pulseDrift, tick, 15)
  const jitter = noiseAt(seed + STREAM.pulseJitter, tick)
  return 0.6 * breathing + 0.5 * drift + 0.4 * jitter
}

/**
 * Whole degrees read by the watch at `at`: the air of the camp station for that hour and that expedition day
 * (`weatherAt(at, daySeed).airC`), so the wrist and the « Environnement du camp » panel always show the same value.
 * No thermometer noise on top: on whole degrees it would only make the two screens disagree now and then.
 * An unreadable clock assumes the hottest hour.
 */
export function ambientTempC(at: string, daySeed: number): number {
  const time = Date.parse(at)
  return Number.isNaN(time) ? AIR_PEAK_C : weatherAt(time, daySeed).airC
}
