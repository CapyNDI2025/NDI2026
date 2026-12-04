import { mulberry32 } from '../account-lifecycle/celebration/particles.ts'
import { namibHour } from '../namib-pulse/vitals.ts'

/** Weather at the camp station for one hour, Namib desert in austral summer. */
export interface CampWeather {
  /** Start of the hour, in ms since the epoch. */
  readonly at: number
  /** Local hour at the camp (Africa/Windhoek), 0 to 23. */
  readonly hour: number
  readonly airC: number
  readonly groundC: number
  readonly humidityPct: number
  readonly windKmh: number
  readonly isDay: boolean
  readonly storm: boolean
}

/** First storm hour within the forecast window, `inHours` being 0 when it is already over the camp. */
export interface StormWarning {
  readonly inHours: number
  readonly weather: CampWeather
}

export const HOUR_MS = 3_600_000
/** Sun above the dunes from 6 h to 19 h local time in December. */
const SUNRISE_HOUR = 6
const SUNSET_HOUR = 19
/** Hottest hour of the afternoon: air near 47 °C, sand near 70 °C. */
const PEAK_HOUR = 15
/** Air of the coolest hour (3 h) and how much the sun adds by the hottest one, before the hourly jitter. */
const AIR_NIGHT_C = 21
const AIR_SWING_C = 25
/** Air of the hottest hour without its jitter. */
export const AIR_PEAK_C = AIR_NIGHT_C + AIR_SWING_C
/** Gusts of the afternoon storm, the same as the hazard alert of the watch. */
export const STORM_GUST_KMH = 68
const FORECAST_SCAN_HOURS = 12

/** Hour of the afternoon storm for a given expedition day: between 16 h and 19 h, stable for the day. */
export function stormHour(seed: number): number {
  return 16 + Math.floor(mulberry32(seed)() * 4)
}

/**
 * Weather of the hour that contains `at`: a smooth day curve plus a seeded jitter, the same on every screen. This is
 * the single source of the air temperature: Léa's NamibPulse X1 reads `airC` too (see `ambientTempC`).
 */
export function weatherAt(at: number, seed: number): CampWeather {
  const slot = Math.floor(at / HOUR_MS)
  // The slot starts on the hour and Namibia has no half-hour offset, so the Namibian hour is a whole number.
  const hour = namibHour(slot * HOUR_MS)
  const heat = (1 + Math.cos((2 * Math.PI * (hour - PEAK_HOUR)) / 24)) / 2
  const random = mulberry32(seed * 7919 + slot)
  const jitter = (amplitude: number): number => (random() * 2 - 1) * amplitude
  const firstStormHour = stormHour(seed)
  const storm = hour === firstStormHour || hour === firstStormHour + 1
  return {
    at: slot * HOUR_MS,
    hour,
    airC: Math.round(AIR_NIGHT_C + AIR_SWING_C * heat + jitter(1)),
    groundC: Math.round(16 + 53 * heat + jitter(1)),
    humidityPct: Math.round(9 + 29 * (1 - heat) + jitter(2) + (storm ? 25 : 0)),
    windKmh: storm ? STORM_GUST_KMH : Math.round(12 + 16 * heat + jitter(3)),
    isDay: hour >= SUNRISE_HOUR && hour < SUNSET_HOUR,
    storm,
  }
}

/** `slots` forecasts every `stepHours` after the current hour, for the little timeline. */
export function campForecast(at: number, seed: number, slots = 6, stepHours = 2): readonly CampWeather[] {
  return Array.from({ length: slots }, (_, index) => weatherAt(at + (index + 1) * stepHours * HOUR_MS, seed))
}

/** The storm to warn about within the next twelve hours, `null` when the sky stays clear. */
export function nextStorm(at: number, seed: number): StormWarning | null {
  const inHours = Array.from({ length: FORECAST_SCAN_HOURS + 1 }, (_, index) => index).find((index) => weatherAt(at + index * HOUR_MS, seed).storm)
  return inHours === undefined ? null : { inHours, weather: weatherAt(at + inHours * HOUR_MS, seed) }
}

/** Within this many hours, a coming storm is « imminent » rather than « prévu ». */
const IMMINENT_HOURS = 3

/** The storm line of the camp alerts, in plain words. */
export function describeStorm(storm: StormWarning | null): string {
  if (!storm) {
    return 'Aucun orage prévu dans les 12 prochaines heures.'
  }
  const { inHours, weather } = storm
  if (inHours === 0) {
    return `Orage sur le camp : rafales à ${weather.windKmh} km/h, restez à l’abri.`
  }
  const kind = inHours <= IMMINENT_HOURS ? 'Orage imminent' : 'Orage prévu'
  return `${kind} vers ${weather.hour} h (dans ${inHours} h) : rafales à ${weather.windKmh} km/h.`
}
