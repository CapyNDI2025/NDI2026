import type { Account, AccountStatus } from './types.ts'

/** Regroupe les comptes par statut, les plus récemment modifiés d'abord. */
export function groupByStatus(
  accounts: readonly Account[],
): Readonly<Record<AccountStatus, readonly Account[]>> {
  const sorted = accounts.toSorted((a, b) => b.updatedAt - a.updatedAt)
  const pick = (status: AccountStatus) => sorted.filter((account) => account.status === status)
  return {
    submitted: pick('submitted'),
    in_review: pick('in_review'),
    paused: pick('paused'),
    rejected: pick('rejected'),
    active: pick('active'),
    closure_scheduled: pick('closure_scheduled'),
    closed: pick('closed'),
  }
}
