import { DAY_MS } from '../../src/features/account-lifecycle/config.ts'
import { formatDateTime } from '../../src/features/account-lifecycle/format.ts'
import { EQUIPMENT_LABELS, EXPEDITION_ROLE_LABELS, STATUS_LABELS } from '../../src/features/account-lifecycle/labels.ts'
import { trackerView } from '../../src/features/account-lifecycle/tracker.ts'
import type { Account, LifecycleState, TrackerStepState } from '../../src/features/account-lifecycle/types.ts'
import { clean, padVisible, paint, type Tone } from './ansi.ts'
import { decisionEntries } from './actions.ts'
import { actorName, numberOf, shortDate, statusBadge } from './dossiers.ts'
import { banner, fit, heading, indent, screen, wrap } from './layout.ts'
import { commandsFooter, menuLines } from './menu.ts'

const STEP_MARKS: Readonly<Record<TrackerStepState, readonly [string, Tone]>> = {
  done: ['[✓]', 'mint'],
  current: ['[▸]', 'sun'],
  waiting: ['[…]', 'sky'],
  paused: ['[‖]', 'sun'],
  rejected: ['[✗]', 'alert'],
  upcoming: ['[ ]', 'muted'],
}
const HISTORY_SIZE = 8
const TEXT_WIDTH = 64

function missionDays({ missionStart, missionEnd }: Account['request']): number {
  return Math.round((Date.parse(missionEnd) - Date.parse(missionStart)) / DAY_MS)
}

/** Champ de fiche : libellé en colonne, valeur coupée aux espaces sur les lignes suivantes. */
function field(label: string, value: string): readonly string[] {
  return wrap(value, TEXT_WIDTH).map((line, index) => `${padVisible(index === 0 ? label : '', 12)}${line}`)
}

function profile(account: Account): readonly string[] {
  const { request } = account
  const equipment = request.equipment.map((id) => EQUIPMENT_LABELS[id]).join(', ') || 'aucun'
  const dates = `${shortDate(request.missionStart)} → ${shortDate(request.missionEnd)} (${missionDays(request)} jours)`
  return [
    `${padVisible('Statut', 12)}${statusBadge(account.status)}`,
    ...field('Mission', dates),
    ...field('Matériel', equipment),
    ...field('Motivation', `« ${clean(request.motivation)} »`),
  ]
}

function tracker(account: Account): readonly string[] {
  const view = trackerView(account)
  const steps = view.steps.map((step) => {
    const [mark, tone] = STEP_MARKS[step.state]
    const date = step.at === null ? '' : `${padVisible(step.label, 22)}${paint(formatDateTime(step.at), 'muted')}`
    return `${paint(mark, tone)} ${date || step.label}`
  })
  if (view.reason === null) return steps
  return [...steps, '', paint(`Motif du QG : ${clean(view.reason)}`, 'alert')]
}

function history(state: LifecycleState, account: Account): readonly string[] {
  return account.history.slice(-HISTORY_SIZE).map((entry) => {
    const when = paint(padVisible(formatDateTime(entry.at), 20), 'muted')
    return `${when}${padVisible(STATUS_LABELS[entry.to], 24)}${fit(clean(actorName(state, entry.actorId)), 32)}`
  })
}

/** Fiche d'un dossier : la même frise de suivi que le demandeur voit sur le site. */
export function dossierScreen(
  site: string,
  state: LifecycleState,
  account: Account,
  notice: readonly string[] = [],
): string {
  const { request } = account
  const number = numberOf(state, account.id)
  const decisions = decisionEntries(state, account, number)
  return screen([
    banner('NAMIB FLOW', `Dossier n°${number}`),
    [''],
    notice.length > 0 ? [...indent(notice), ''] : [],
    [heading(`${fit(clean(request.fullName), 40)} · ${EXPEDITION_ROLE_LABELS[request.expeditionRole]}`)],
    indent(profile(account)),
    [''],
    [heading('Suivi de la demande')],
    indent(tracker(account)),
    [''],
    [heading('Historique')],
    indent(history(state, account)),
    decisions.length > 0 ? ['', heading('Décisions du QG'), ...indent(menuLines(site, decisions))] : [],
    commandsFooter(site),
  ])
}
