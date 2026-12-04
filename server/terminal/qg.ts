import type { Account, LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { INCIDENT_LABELS } from '../game/labels.ts'
import { rank, score } from '../game/score.ts'
import type { RunState } from '../game/types.ts'
import { clean, padVisible, paint } from './ansi.ts'
import { numberedAccounts } from './dossiers.ts'
import { liveSummaryLines } from './home.ts'
import { fit, heading, indent, wrap } from './layout.ts'
import { commandsFooter, menuLines, type MenuEntry } from './menu.ts'
import type { View } from './view.ts'

const LEADERBOARD_SIZE = 10
const SUGGESTED_RESUPPLIES = 3
/** N°, aventurier, jour, score, puis le rang en dernière colonne, sans largeur fixe. */
const COLUMNS = [5, 22, 8, 7] as const

/** Une partie et son aventurier, avec son numéro d'arrivée. */
interface Entry {
  readonly number: number
  readonly account: Account
  readonly run: RunState
}

function entriesOf(state: LifecycleState, runs: readonly RunState[]): readonly Entry[] {
  const accounts = numberedAccounts(state)
  return runs.flatMap((run) => {
    const index = accounts.findIndex((account) => account.id === run.accountId)
    const account = accounts[index]
    return account === undefined ? [] : [{ number: index + 1, account, run }]
  })
}

function row(cells: readonly string[]): string {
  return cells.map((cell, index) => padVisible(cell, COLUMNS[index] ?? 0)).join('')
}

function name(entry: Entry): string {
  return fit(clean(entry.account.request.fullName), COLUMNS[1] - 1)
}

function incidents(site: string, entries: readonly Entry[]): readonly string[] {
  const live = entries.flatMap((entry) => (entry.run.incident === null ? [] : [{ entry, incident: entry.run.incident }]))
  if (live.length === 0) return [paint('Aucun imprévu en cours : le désert est calme.', 'mint')]
  return live.flatMap(({ entry, incident }) => {
    const what = `${INCIDENT_LABELS[incident.type]} · erreurs ${incident.mistakes}/2`
    const helico: MenuEntry = { label: `Hélicoptère pour n°${entry.number}`, path: '/qg', form: `action=helico&aventurier=${entry.number}` }
    return [`${paint(`n°${entry.number}`, 'sun')} ${name(entry)} · ${paint(what, 'alert')}`, ...(entry.run.hqUsed.helico ? [] : menuLines(site, [helico]))]
  })
}

function leaderboard(entries: readonly Entry[]): readonly string[] {
  const top = entries.toSorted((a, b) => score(b.run.stats) - score(a.run.stats)).slice(0, LEADERBOARD_SIZE)
  if (top.length === 0) return [paint('Aucune partie pour l’instant : créez votre perso avec /nouveau.', 'muted')]
  const lines = top.map((entry) => {
    const points = score(entry.run.stats)
    return row([paint(String(entry.number).padStart(3), 'sun'), name(entry), `${entry.run.day}/${entry.run.totalDays}`, String(points), rank(points)])
  })
  return [paint(row(['N°', 'AVENTURIER', 'JOUR', 'SCORE', 'RANG']), 'muted'), ...lines]
}

function interventions(site: string, entries: readonly Entry[]): readonly string[] {
  const help = wrap('Une de chaque par aventurier et par jour : ravitailler (batteries pleines, eau et vivres), helico (pendant un imprévu).', 76)
  const targets = entries.filter((entry) => entry.run.phase !== 'mission-over' && !entry.run.hqUsed.resupply).slice(0, SUGGESTED_RESUPPLIES)
  const commands = targets.map((entry): MenuEntry => ({
    label: `Ravitailler n°${entry.number} · ${name(entry)}`,
    path: '/qg',
    form: `action=ravitailler&aventurier=${entry.number}`,
  }))
  return [...help.map((line) => paint(line, 'muted')), ...menuLines(site, commands)]
}

/** Salle du QG : parties en cours, imprévus actifs avec l'hélicoptère prêt, classement et ravitaillements. */
export function qgView(site: string, state: LifecycleState, runs: readonly RunState[], notice: readonly string[] = []): View {
  const entries = entriesOf(state, runs)
  const playing = entries.filter((entry) => entry.run.phase !== 'mission-over').length
  const outing = entries.filter((entry) => entry.run.phase === 'outing').length
  const alerts = entries.filter((entry) => entry.run.incident !== null).length
  return {
    subtitle: 'Salle du QG',
    panel: [
      '',
      paint('SALLE DU QG · STAR COMMAND', 'strong'),
      'Le QG veille sur chaque expédition.',
      '',
      `${playing} partie(s) en cours`,
      `${outing} en sortie`,
      paint(`${alerts} imprévu(s) actif(s)`, alerts > 0 ? 'alert' : 'mint'),
      '',
      ...liveSummaryLines(state),
    ],
    scene: 'dish',
    body: [
      ...(notice.length > 0 ? [...indent(notice), ''] : []),
      heading('Imprévus en cours'),
      ...indent(incidents(site, entries)),
      '',
      heading('Classement'),
      ...indent(leaderboard(entries)),
      '',
      heading('Interventions'),
      ...indent(interventions(site, entries)),
      ...commandsFooter(site),
    ],
  }
}
