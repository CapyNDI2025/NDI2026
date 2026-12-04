import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import type { RunState } from '../game/types.ts'
import { clean, padVisible, paint } from './ansi.ts'
import { numberedAccounts, ROLE_SHORT, statusBadge } from './dossiers.ts'
import { fit, heading, indent } from './layout.ts'
import { commandsFooter } from './menu.ts'
import { liveSummaryLines } from './home.ts'
import { stepShort } from './progress.ts'
import type { View } from './view.ts'

/** N°, membre, rôle, statut, jour, puis l'étape : 77 colonnes au plus. */
const COLUMNS = [4, 18, 12, 23, 7] as const
/** Au-delà, les dossiers les plus anciens restent consultables par leur numéro. */
const MAX_ROWS = 15

function row(cells: readonly string[]): string {
  return cells.map((cell, index) => padVisible(cell, COLUMNS[index] ?? 0)).join('')
}

/** Registre de l'expédition : le même que la file du QG sur `/acces`, une ligne par dossier et sa progression. */
export function teamView(site: string, state: LifecycleState, runs: readonly RunState[]): View {
  const accounts = numberedAccounts(state)
  const byAccount = new Map(runs.map((run) => [run.accountId, run]))
  const shown = accounts.slice(-MAX_ROWS)
  const hidden = accounts.length - shown.length
  const lines = shown.map((account) => {
    const { request } = account
    const run = byAccount.get(account.id)
    return row([
      paint(String(accounts.indexOf(account) + 1).padStart(2), 'sun'),
      fit(clean(request.fullName), COLUMNS[1] - 1),
      ROLE_SHORT[request.expeditionRole],
      statusBadge(account.status),
      run === undefined ? '—' : `${run.day}/${run.totalDays}`,
      run === undefined ? '—' : stepShort(run),
    ])
  })
  return {
    subtitle: "Registre de l'expédition",
    panel: [
      '',
      paint('LE CAMP DE BASE', 'strong'),
      'Chaque membre, son statut et son jour.',
      '',
      ...liveSummaryLines(state),
      '',
      paint('Une fiche par membre : /aventurier/1…', 'muted'),
    ],
    scene: 'camp',
    body: [
      heading("Membres de l'expédition"),
      ...indent([paint(row(['N°', 'MEMBRE', 'RÔLE', 'STATUT', 'JOUR', 'ÉTAPE']), 'muted'), ...lines]),
      ...(hidden > 0 ? indent([paint(`… et ${hidden} dossiers plus anciens, consultables par leur numéro.`, 'muted')]) : []),
      ...commandsFooter(site),
    ],
  }
}
