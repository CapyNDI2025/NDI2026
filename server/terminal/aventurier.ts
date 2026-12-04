import { DAY_MS } from '../../src/features/account-lifecycle/config.ts'
import { formatDateTime } from '../../src/features/account-lifecycle/format.ts'
import { accountHandle } from '../../src/features/account-lifecycle/handle.ts'
import { EQUIPMENT_LABELS, EXPEDITION_ROLE_LABELS } from '../../src/features/account-lifecycle/labels.ts'
import { trackerView } from '../../src/features/account-lifecycle/tracker.ts'
import type { Account, LifecycleState, TrackerStepState } from '../../src/features/account-lifecycle/types.ts'
import type { RunState } from '../game/types.ts'
import { clean, padVisible, paint, type Tone } from './ansi.ts'
import { decisionEntries } from './actions.ts'
import { actorName, numberOf, panelName, shortDate, STATUS_SHORT, statusBadge } from './dossiers.ts'
import { fit, heading, indent, noticeBlock, wrap } from './layout.ts'
import { storyNotice } from './journee.ts'
import { commandsFooter, menuLines } from './menu.ts'
import { canPlay, scoreLine, stepShort } from './progress.ts'
import type { View } from './view.ts'

const STEP_MARKS: Readonly<Record<TrackerStepState, readonly [string, Tone]>> = {
  done: ['[✓]', 'mint'],
  current: ['[▸]', 'sun'],
  waiting: ['[…]', 'sand'],
  paused: ['[‖]', 'sun'],
  rejected: ['[✗]', 'alert'],
  upcoming: ['[ ]', 'muted'],
}
const HISTORY_SIZE = 8
const TEXT_WIDTH = 64
/** Valeur d'une ligne de l'encart, après son libellé de 10 colonnes. */
const CARD_VALUE_WIDTH = 30

function missionDays({ missionStart, missionEnd }: Account['request']): number {
  return Math.round((Date.parse(missionEnd) - Date.parse(missionStart)) / DAY_MS)
}

/** Champ de fiche : libellé en colonne, valeur coupée aux espaces sur les lignes suivantes. */
function field(label: string, value: string): readonly string[] {
  return wrap(value, TEXT_WIDTH).map((line, index) => `${padVisible(index === 0 ? label : '', 12)}${line}`)
}

/** Encart de la fiche : nom, rôle, numéro, compte (celui de `/acces`), statut et dates, à la largeur de l'encart. */
function card(account: Account, number: number): readonly string[] {
  const { request } = account
  return [
    '',
    panelName(account),
    paint(EXPEDITION_ROLE_LABELS[request.expeditionRole], 'sky'),
    '',
    `${padVisible('Numéro', 10)}${number}`,
    `${padVisible('Compte', 10)}${fit(clean(accountHandle(account)), CARD_VALUE_WIDTH)}`,
    `${padVisible('Statut', 10)}${statusBadge(account.status)}`,
    `${padVisible('Mission', 10)}${shortDate(request.missionStart)} → ${shortDate(request.missionEnd)}`,
    `${padVisible('Durée', 10)}${missionDays(request)} jours`,
  ]
}

function profile(account: Account): readonly string[] {
  const { request } = account
  const equipment = request.equipment.map((id) => EQUIPMENT_LABELS[id]).join(', ') || 'aucun'
  return [...field('Matériel', equipment), ...field('Motivation', `« ${clean(request.motivation)} »`)]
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
    return `${when}${padVisible(STATUS_SHORT[entry.to], 24)}${fit(clean(actorName(state, entry.actorId)), 32)}`
  })
}

/** Bloc « Partie » d'un compte qui peut jouer : jour, étape, score, rang, découvertes et commande pour jouer. */
function game(site: string, account: Account, number: number, run: RunState | null): readonly string[] {
  if (!canPlay(account.status)) return []
  const play = menuLines(site, [{ label: 'Jouer la journée', path: `/aventurier/${number}/journee` }])
  const progress = run === null
    ? [paint('Pas encore de partie : la première action crée le jour 1.', 'muted')]
    : [
        `${padVisible('Jour', 12)}${run.day}/${run.totalDays} · ${stepShort(run)}`,
        `${padVisible('Bilan', 12)}${scoreLine(run)}`,
        ...field('Découvertes', run.stats.discoveries.join(', ') || 'aucune pour l’instant'),
      ]
  return [heading('Partie'), ...indent([...progress, ...play]), '']
}

/** Fiche d'un aventurier : son dossier, avec la même frise de suivi que le demandeur voit sur le site. */
export function aventurierView(
  site: string,
  state: LifecycleState,
  account: Account,
  notice: readonly string[] = [],
  run: RunState | null = null,
): View {
  const number = numberOf(state, account.id)
  const decisions = decisionEntries(state, account, number)
  return {
    subtitle: `Aventurier n°${number}`,
    panel: card(account, number),
    scene: 'helmet',
    body: [
      ...noticeBlock([...storyNotice(account), ...notice]),
      ...game(site, account, number, run),
      heading('Dossier'),
      ...indent(profile(account)),
      '',
      heading('Suivi de la demande'),
      ...indent(tracker(account)),
      '',
      heading('Historique'),
      ...indent(history(state, account)),
      ...(decisions.length > 0 ? ['', heading('Décisions du QG'), ...indent(menuLines(site, decisions))] : []),
      ...commandsFooter(site),
    ],
  }
}
