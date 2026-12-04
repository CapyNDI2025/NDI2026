import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { clean, padVisible, paint } from './ansi.ts'
import { numberedAccounts, ROLE_SHORT, shortDate, statusBadge } from './dossiers.ts'
import { banner, fit, heading, indent, screen } from './layout.ts'
import { commandsFooter } from './menu.ts'
import { liveSummary } from './home.ts'

const COLUMNS = [4, 17, 12, 14] as const
/** Au-delà, les dossiers les plus anciens restent consultables par leur numéro. */
const MAX_ROWS = 15

/** `10/12/26` devient `10/12` : l'année complète reste sur la fiche du dossier. */
function dayMonth(iso: string): string {
  return shortDate(iso).slice(0, 5)
}

function row(cells: readonly string[]): string {
  return cells.map((cell, index) => padVisible(cell, COLUMNS[index] ?? 0)).join('')
}

/** Registre de l'expédition : le même que la file du QG sur `/acces`, une ligne par dossier. */
export function teamScreen(site: string, state: LifecycleState): string {
  const accounts = numberedAccounts(state)
  const shown = accounts.slice(-MAX_ROWS)
  const hidden = accounts.length - shown.length
  const lines = shown.map((account) => {
    const { request } = account
    return row([
      paint(String(accounts.indexOf(account) + 1).padStart(2), 'sun'),
      fit(clean(request.fullName), COLUMNS[1] - 1),
      ROLE_SHORT[request.expeditionRole],
      `${dayMonth(request.missionStart)} → ${dayMonth(request.missionEnd)}`,
      statusBadge(account.status),
    ])
  })
  return screen([
    banner('NAMIB FLOW', "Registre de l'expédition"),
    [''],
    indent([liveSummary(state), '']),
    [heading("Membres de l'expédition")],
    indent([paint(row(['N°', 'MEMBRE', 'RÔLE', 'MISSION', 'STATUT']), 'muted'), ...lines]),
    hidden > 0 ? indent([paint(`… et ${hidden} dossiers plus anciens, consultables par leur numéro.`, 'muted')]) : [],
    commandsFooter(site),
  ])
}
