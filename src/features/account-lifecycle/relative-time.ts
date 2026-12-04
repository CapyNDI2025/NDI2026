import { DAY_MS, HOUR_MS, MINUTE_MS } from './config.ts'
import { formatDateTime } from './format.ts'

/** Même fuseau que `format.ts` : « hier » et la date complète désignent la même journée. */
const TIME_ZONE = 'Europe/Paris'
const WEEK_DAYS = 7

/** `en-CA` écrit la date `YYYY-MM-DD`. */
const dayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE })
const weekdayFormatter = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: TIME_ZONE })

/** Rang du jour calendaire à Paris, insensible aux changements d'heure. */
function parisDay(ms: number): number {
  return Date.parse(`${dayFormatter.format(ms)}T00:00:00Z`) / DAY_MS
}

/** « 14:05 » : l'heure de `formatDateTime`, pour rester identique à la date complète. */
function clock(ms: number): string {
  return formatDateTime(ms).slice(-5)
}

/**
 * Temps écoulé lisible : « à l'instant », « il y a 3 min », « il y a 2 h », « hier à 14:05 », « mardi à 09:30 »,
 * puis la date complète au-delà d'une semaine. Une date future (horloge de démo remise à zéro) s'écrit en entier.
 */
export function formatRelativeTime(at: number, now: number): string {
  const elapsed = now - at
  if (elapsed <= -MINUTE_MS) {
    return formatDateTime(at)
  }
  if (elapsed < MINUTE_MS) {
    return "à l'instant"
  }
  if (elapsed < HOUR_MS) {
    return `il y a ${Math.floor(elapsed / MINUTE_MS)} min`
  }
  const days = parisDay(now) - parisDay(at)
  if (days === 0) {
    return `il y a ${Math.floor(elapsed / HOUR_MS)} h`
  }
  if (days === 1) {
    return `hier à ${clock(at)}`
  }
  return days < WEEK_DAYS ? `${weekdayFormatter.format(at)} à ${clock(at)}` : formatDateTime(at)
}
