import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { clean, padVisible, paint } from './ansi.ts'
import { numberedAccounts, ROLE_SHORT, shortDate, statusBadge } from './dossiers.ts'
import { fit, heading, indent } from './layout.ts'
import { commandsFooter } from './menu.ts'
import { liveSummaryLines } from './home.ts'
import type { View } from './view.ts'

const COLUMNS = [4, 19, 12, 20] as const
/** Au-delà, les dossiers les plus anciens restent consultables par leur numéro. */
const MAX_ROWS = 15

function row(cells: readonly string[]): string {
  return cells.map((cell, index) => padVisible(cell, COLUMNS[index] ?? 0)).join('')
}

/** Registre de l'expédition : le même que la file du QG sur `/acces`, une ligne par dossier. */
export function teamView(site: string, state: LifecycleState): View {
  const accounts = numberedAccounts(state)
  const shown = accounts.slice(-MAX_ROWS)
  const hidden = accounts.length - shown.length
  const lines = shown.map((account) => {
    const { request } = account
    return row([
      paint(String(accounts.indexOf(account) + 1).padStart(2), 'sun'),
      fit(clean(request.fullName), COLUMNS[1] - 1),
      ROLE_SHORT[request.expeditionRole],
      `${shortDate(request.missionStart)} → ${shortDate(request.missionEnd)}`,
      statusBadge(account.status),
    ])
  })
  return {
    subtitle: "Registre de l'expédition",
    panel: [
      '',
      paint('LE CAMP DE BASE', 'strong'),
      'Chaque membre, son rôle et sa mission.',
      '',
      ...liveSummaryLines(state),
      '',
      paint('Une fiche par membre : /aventurier/1…', 'muted'),
    ],
    scene: 'camp',
    body: [
      heading("Membres de l'expédition"),
      ...indent([paint(row(['N°', 'MEMBRE', 'RÔLE', 'MISSION', 'STATUT']), 'muted'), ...lines]),
      ...(hidden > 0 ? indent([paint(`… et ${hidden} dossiers plus anciens, consultables par leur numéro.`, 'muted')]) : []),
      ...commandsFooter(site),
    ],
  }
}
