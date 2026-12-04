import { HOUR_MS } from './config.ts'
import { formatCountdown } from './format.ts'
import type { Account, AccountStatus } from './types.ts'

export type SortMode = 'oldest' | 'newest' | 'name'
export type SlaLevel = 'ok' | 'warn' | 'late'

export interface WaitingInfo {
  readonly text: string
  readonly level: SlaLevel
}

export const SORT_LABELS: Readonly<Record<SortMode, string>> = {
  oldest: 'Plus ancienne d’abord',
  newest: 'Plus récente d’abord',
  name: 'Nom (A à Z)',
}

/** En dessous : vert. */
export const SLA_WARN_MS = 4 * HOUR_MS
/** Au-delà : rouge. */
export const SLA_LATE_MS = 24 * HOUR_MS

const PENDING_STATUSES: ReadonlySet<AccountStatus> = new Set(['submitted', 'in_review'])
const COMBINING_MARKS = /\p{M}/gu

/** Minuscules sans accents ni espaces de bord : « Léa  » devient « lea ». */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase().trim()
}

/** Tous les mots de la recherche doivent apparaître dans le nom, l'e-mail, l'identifiant de compte ou le login. */
export function matchesQuery(account: Account, query: string): boolean {
  const haystack = normalizeText(
    [account.request.fullName, account.request.email, account.id, account.login ?? ''].join(' '),
  )
  return normalizeText(query)
    .split(/\s+/u)
    .every((word) => haystack.includes(word))
}

const COLLATOR = new Intl.Collator('fr', { sensitivity: 'base' })

/** Tri stable : à égalité, l'ordre d'entrée est conservé. */
export function sortAccounts(accounts: readonly Account[], mode: SortMode): readonly Account[] {
  const compare: Readonly<Record<SortMode, (a: Account, b: Account) => number>> = {
    oldest: (a, b) => a.createdAt - b.createdAt,
    newest: (a, b) => b.createdAt - a.createdAt,
    name: (a, b) => COLLATOR.compare(a.request.fullName, b.request.fullName),
  }
  return accounts.toSorted(compare[mode])
}

export function slaLevel(elapsedMs: number): SlaLevel {
  if (elapsedMs < SLA_WARN_MS) {
    return 'ok'
  }
  return elapsedMs <= SLA_LATE_MS ? 'warn' : 'late'
}

/** Ancienneté d'une demande à traiter (« en attente depuis 2 h 14 min »), `null` pour les autres statuts. */
export function waitingInfo(account: Account, now: number): WaitingInfo | null {
  if (!PENDING_STATUSES.has(account.status)) {
    return null
  }
  const elapsed = Math.max(0, now - account.createdAt)
  return {
    text: `en attente depuis ${formatCountdown(Math.max(1, elapsed))}`,
    level: slaLevel(elapsed),
  }
}

export function resultsLabel(count: number): string {
  if (count === 0) {
    return 'Aucune demande affichée'
  }
  return count === 1 ? '1 demande affichée' : `${count} demandes affichées`
}
