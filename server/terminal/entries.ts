import type { Account, LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { score } from '../game/score.ts'
import type { RunState } from '../game/types.ts'
import { numberedAccounts } from './dossiers.ts'

/** Taille du classement, au terminal (`/qg`) comme sur le site. */
const LEADERBOARD_SIZE = 10

/** Une partie et son aventurier, avec son numéro d'arrivée (l'adresse courte des commandes). */
export interface RunEntry {
  readonly number: number
  readonly account: Account
  readonly run: RunState
}

/** Parties dont le compte existe encore, chacune avec son aventurier numéroté. */
export function runEntries(state: LifecycleState, runs: readonly RunState[]): readonly RunEntry[] {
  const accounts = numberedAccounts(state)
  return runs.flatMap((run) => {
    const index = accounts.findIndex((account) => account.id === run.accountId)
    const account = accounts[index]
    return account === undefined ? [] : [{ number: index + 1, account, run }]
  })
}

/** Les meilleurs scores d'abord, dans la limite du classement. */
export function leaders(entries: readonly RunEntry[]): readonly RunEntry[] {
  return entries.toSorted((a, b) => score(b.run.stats) - score(a.run.stats)).slice(0, LEADERBOARD_SIZE)
}
