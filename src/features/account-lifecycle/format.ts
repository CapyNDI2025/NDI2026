import { DAY_MS, HOUR_MS, MINUTE_MS } from './config.ts'

const TIME_ZONE = 'Europe/Paris'
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const dateTimeFormatter = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: TIME_ZONE,
})

const dateFormatter = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: TIME_ZONE })

/** Exemple : « 4 déc. 2026, 03:00 » (heure de Paris). */
export function formatDateTime(ms: number): string {
  return dateTimeFormatter.format(ms)
}

/** Exemple : « 4 décembre 2026 » (heure de Paris). */
export function formatDate(ms: number): string {
  return dateFormatter.format(ms)
}

/** Durée restante lisible : « 2 j 4 h », « 3 h 12 min », « 12 min », « moins d'une minute », « échéance atteinte ». */
export function formatCountdown(ms: number): string {
  if (ms <= 0) {
    return 'échéance atteinte'
  }
  if (ms < MINUTE_MS) {
    return "moins d'une minute"
  }
  const days = Math.floor(ms / DAY_MS)
  const hours = Math.floor((ms % DAY_MS) / HOUR_MS)
  const minutes = Math.floor((ms % HOUR_MS) / MINUTE_MS)
  if (days > 0) {
    return `${days} j ${hours} h`
  }
  if (hours > 0) {
    return `${hours} h ${minutes} min`
  }
  return `${minutes} min`
}

/** Date ISO `YYYY-MM-DD` (UTC) d'un horodatage, pour les champs `<input type="date">`. */
export function epochToIsoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

/** Horodatage de minuit UTC d'une date ISO `YYYY-MM-DD`, ou `null` si la date est invalide. */
export function isoDateToEpoch(iso: string): number | null {
  if (!ISO_DATE_PATTERN.test(iso)) {
    return null
  }
  const ms = Date.parse(`${iso}T00:00:00Z`)
  if (Number.isNaN(ms) || epochToIsoDate(ms) !== iso) {
    return null
  }
  return ms
}
