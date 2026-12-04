import { DAY_MS } from './config.ts'
import { formatCountdown } from './format.ts'
import type { Account, AccountStatus, LifecycleState } from './types.ts'

/** Ce que le tableau de bord lit de l'état. La boîte du QG suffit : chaque rappel de fermeture part à toute l'équipe. */
export type DashboardSource = Pick<LifecycleState, 'accounts' | 'notifications'>

/** Demandes reçues pendant un jour UTC, `start` étant son minuit UTC. */
export interface DayCount {
  readonly start: number
  readonly count: number
}

export interface HqStats {
  readonly toProcess: number
  readonly paused: number
  /** Comptes ouverts, fermeture programmée comprise, comme la section « Comptes actifs » de la file. */
  readonly active: number
  readonly closureScheduled: number
  readonly remindersSent: number
  readonly closed: number
  /** Délai moyen de l'envoi à l'activation, `null` tant qu'aucun compte n'a été validé. */
  readonly averageValidationMs: number | null
  /** Attente de la plus ancienne demande à traiter, `null` si la file est vide. */
  readonly oldestWaitMs: number | null
  /** Les 7 derniers jours UTC, du plus ancien à aujourd'hui. */
  readonly receivedPerDay: readonly DayCount[]
  readonly receivedTotal: number
}

const WINDOW_DAYS = 7
const TO_PROCESS: readonly AccountStatus[] = ['submitted', 'in_review']
const OPEN: readonly AccountStatus[] = ['active', 'closure_scheduled']

/** Jours UTC, comme les dates de mission et de fermeture : le découpage ne dépend pas du fuseau de la machine. */
const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: 'UTC' })

function countIn(accounts: readonly Account[], statuses: readonly AccountStatus[]): number {
  return accounts.filter((account) => statuses.includes(account.status)).length
}

/** La première activation de l'historique : une fermeture annulée ramène aussi le compte à `active`. */
function validationDelay(account: Account): number | null {
  const activation = account.history.find((entry) => entry.to === 'active')
  return activation === undefined ? null : activation.at - account.createdAt
}

function average(values: readonly number[]): number | null {
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length
}

/** Bornée à 0 : après un retour au présent, une demande créée dans le futur de la démo attend depuis 0 ms. */
function oldestWait(accounts: readonly Account[], now: number): number | null {
  const sentAt = accounts.filter((account) => TO_PROCESS.includes(account.status)).map((account) => account.createdAt)
  return sentAt.length === 0 ? null : Math.max(0, now - Math.min(...sentAt))
}

function receivedPerDay(accounts: readonly Account[], now: number): readonly DayCount[] {
  const firstDay = Math.floor(now / DAY_MS) - WINDOW_DAYS + 1
  return Array.from({ length: WINDOW_DAYS }, (_, index) => {
    const day = firstDay + index
    const count = accounts.filter((account) => Math.floor(account.createdAt / DAY_MS) === day).length
    return { start: day * DAY_MS, count }
  })
}

/** Chiffres clés de l'espace QG à l'instant `now` (horloge de démonstration comprise). */
export function hqStats({ accounts, notifications }: DashboardSource, now: number): HqStats {
  const days = receivedPerDay(accounts, now)
  return {
    toProcess: countIn(accounts, TO_PROCESS),
    paused: countIn(accounts, ['paused']),
    active: countIn(accounts, OPEN),
    closureScheduled: countIn(accounts, ['closure_scheduled']),
    remindersSent: notifications.filter((notification) => notification.kind === 'closure_reminder').length,
    closed: countIn(accounts, ['closed']),
    averageValidationMs: average(accounts.map(validationDelay).filter((delay) => delay !== null)),
    oldestWaitMs: oldestWait(accounts, now),
    receivedPerDay: days,
    receivedTotal: days.reduce((sum, day) => sum + day.count, 0),
  }
}

/** Durée écoulée lisible ; une durée nulle se lit « moins d'une minute », et non « échéance atteinte ». */
export function formatElapsed(ms: number): string {
  return formatCountdown(Math.max(1, ms))
}

/** « 0 demande », « 1 demande », « 2 demandes ». */
export function formatRequestCount(count: number): string {
  return `${count} ${count > 1 ? 'demandes' : 'demande'}`
}

/** Résumé de la courbe pour les lecteurs d'écran, du plus ancien jour à aujourd'hui : « 3 demandes lundi, 5 mardi… ». */
export function describeReceived(days: readonly DayCount[]): string {
  return days
    .map(({ start, count }, index) => `${index === 0 ? formatRequestCount(count) : count} ${weekday.format(start)}`)
    .join(', ')
}
