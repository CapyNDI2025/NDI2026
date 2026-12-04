import { seededRandom } from '../account-lifecycle/card-pattern.ts'
import { namibHour } from './vitals.ts'

/** Seed of Léa's NamibPulse X1: the same seed always replays the same sensor series. */
export const WATCH_SEED = 0x4e505831

/** Increment of mulberry32: its n-th draw only depends on `seed + n × MULBERRY_STEP`. */
const MULBERRY_STEP = 0x6d2b79f5

/** Independent noise streams drawn from the same seed. */
const STREAM = { pulseDrift: 1, pulseJitter: 2, weather: 3, thermometer: 4 } as const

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

const NIGHT_MIN_C = 16
const DAY_MAX_C = 43
const COOLEST_HOUR = 5
const HOTTEST_HOUR = 14

/** Air temperature of a December day in the Namib: 16 °C at dawn (5 h), 43 °C at 14 h, warming fast and cooling slowly. */
export function diurnalTempC(hour: number): number {
  const warming = hour >= COOLEST_HOUR && hour < HOTTEST_HOUR
  const progress = warming
    ? (hour - COOLEST_HOUR) / (HOTTEST_HOUR - COOLEST_HOUR)
    : (hour - HOTTEST_HOUR + 24) % 24 / (24 - HOTTEST_HOUR + COOLEST_HOUR)
  const swing = ((DAY_MAX_C - NIGHT_MIN_C) * (1 - Math.cos(Math.PI * progress))) / 2
  return warming ? NIGHT_MIN_C + swing : DAY_MAX_C - swing
}

/**
 * Whole degrees read by the watch at `at` (Namibian time) and second `tick`: the day-night curve, a weather drift
 * of ±1 °C over a few minutes and ±0.4 °C of thermometer noise. An unreadable clock assumes the hottest hour.
 */
export function ambientTempC(at: string, tick: number, seed = WATCH_SEED): number {
  const hour = namibHour(at)
  const climate = Number.isNaN(hour) ? DAY_MAX_C : diurnalTempC(hour)
  const weather = smoothNoise(seed + STREAM.weather, tick, 120)
  return Math.round(climate + weather + 0.4 * noiseAt(seed + STREAM.thermometer, tick))
}
