import { DAY_MS, MIN_CLOSURE_DELAY_MS, REMINDER_BEFORE_MS } from './config.ts'
import { epochToIsoDate, formatCountdown } from './format.ts'
import type { Account, ClosurePlan } from './types.ts'

function scheduledClosure(account: Account): ClosurePlan | null {
  if (account.status !== 'closure_scheduled') {
    return null
  }
  return account.closure
}

/** Ids des comptes dont le rappel de fermeture est dû et n'a pas encore été envoyé. */
export function dueReminders(accounts: readonly Account[], now: number): readonly string[] {
  return accounts
    .filter((account) => {
      const closure = scheduledClosure(account)
      return closure !== null && closure.reminderSentAt === null && now >= closure.closeAt - REMINDER_BEFORE_MS
    })
    .map((account) => account.id)
}

/** Ids des comptes dont la fermeture programmée est arrivée à échéance. */
export function dueClosures(accounts: readonly Account[], now: number): readonly string[] {
  return accounts
    .filter((account) => {
      const closure = scheduledClosure(account)
      return closure !== null && now >= closure.closeAt
    })
    .map((account) => account.id)
}

/** Marque le rappel comme envoyé à l'instant `now`. Sans fermeture programmée, le compte est renvoyé tel quel. */
export function markReminderSent(account: Account, now: number): Account {
  const closure = scheduledClosure(account)
  if (closure === null) {
    return account
  }
  return { ...account, closure: { ...closure, reminderSentAt: now } }
}

/**
 * Première date ISO autorisée pour une fermeture : le premier minuit UTC
 * qui est au moins `now + MIN_CLOSURE_DELAY_MS`.
 */
export function earliestClosureDate(now: number): string {
  const earliest = now + MIN_CLOSURE_DELAY_MS
  const midnight = Math.ceil(earliest / DAY_MS) * DAY_MS
  return epochToIsoDate(midnight)
}

/** Compte à rebours avant la fermeture programmée, ou `null` sans fermeture programmée. */
export function closureCountdown(account: Account, now: number): string | null {
  const closure = scheduledClosure(account)
  if (closure === null) {
    return null
  }
  return formatCountdown(closure.closeAt - now)
}
