/**
 * Toasts des nouveaux messages : détection entre deux instantanés de l'état, file bornée et décompte
 * d'expiration. Les minuteurs sont injectables pour les tests aux timers factices.
 */
import type { Notification } from './types.ts'

/** Au-delà, le toast le plus ancien cède sa place : le message reste dans la boîte de réception. */
export const TOAST_LIMIT = 3
export const TOAST_DURATION_MS = 6_000

export interface ToastTimers {
  readonly now: () => number
  readonly setTimeout: (callback: () => void, ms: number) => number
  readonly clearTimeout: (id: number) => void
}

/** Fonctions fléchées : une méthode du navigateur appelée détachée lève « Illegal invocation ». */
export const BROWSER_TIMERS: ToastTimers = {
  now: () => Date.now(),
  setTimeout: (callback, ms) => window.setTimeout(callback, ms),
  clearTimeout: (id) => window.clearTimeout(id),
}

const timeFormatter = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'short', timeZone: 'Europe/Paris' })

/** Heure d'un message, à Paris : « 03:00 ». */
export function formatToastTime(ms: number): string {
  return timeFormatter.format(ms)
}

/**
 * Messages du destinataire absents de l'instantané précédent, la dernière arrivée en tête. Aucun au premier
 * instantané (`previous` à `null`) : l'historique déjà présent au chargement ne déclenche pas de toast.
 */
export function freshNotifications(
  previous: readonly Notification[] | null,
  next: readonly Notification[],
  recipientId: string,
): readonly Notification[] {
  if (previous === null) return []
  const known = new Set(previous.map(({ id }) => id))
  return next.filter(({ id, to }) => to.includes(recipientId) && !known.has(id)).toReversed()
}

/** File la plus récente en tête, bornée à `TOAST_LIMIT`. */
export function enqueueToasts(queue: readonly Notification[], fresh: readonly Notification[]): readonly Notification[] {
  return [...fresh, ...queue].slice(0, TOAST_LIMIT)
}

export function dismissToast(queue: readonly Notification[], id: string): readonly Notification[] {
  return queue.filter((toast) => toast.id !== id)
}

/** Temps restant après une période de décompte (entre deux pauses), jamais négatif. */
export function remainingAfter(remainingMs: number, elapsedMs: number): number {
  return Math.max(0, remainingMs - elapsedMs)
}
