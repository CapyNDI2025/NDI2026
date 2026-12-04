import { EXPEDITION_ROLE_LABELS, STATUS_LABELS } from '../../src/features/account-lifecycle/labels.ts'
import type { Account, LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { getMascotGuidance } from '../../src/features/namib-flow/logic.ts'
import type { AlertType, CardId, MissionEvent } from '../../src/features/namib-flow/types.ts'
import { ROLE_PERKS } from '../game/labels.ts'
import { availableActions } from '../game/play.ts'
import type { IncidentType, RunState } from '../game/types.ts'
import type { SceneId } from './3d/scenes.ts'
import { decisionEntries } from './actions.ts'
import { clean, paint, type Tone } from './ansi.ts'
import { numberOf, panelName } from './dossiers.ts'
import { phaseLines } from './journee-blocks.ts'
import { fit, heading, indent, noticeBlock, wrap } from './layout.ts'
import { commandsFooter, menuLines, type MenuEntry } from './menu.ts'
import { scoreLine, stepTitle } from './progress.ts'
import { PANEL_TEXT_WIDTH, type View } from './view.ts'

const BODY_TEXT = 74
const NOTICE_TEXT = 76
/** Léa Martin, le compte `demo-member` de la démo (`seed.ts`) : l'héroïne du site, au jour 47 sur sa montre. */
const STORY_EXPLORER_ID = 'demo-member'
const STORY_NOTICE =
  'Léa vit le jour 47 de sa traversée sur sa montre NamibPulse X1 (/montre). Ici, sa partie d’entraînement repart du jour 1.'

/** Pour Léa seulement : sa vraie traversée d'abord, pour que le jour 1 de sa partie ne la contredise pas. */
export function storyNotice(account: Account): readonly string[] {
  if (account.id !== STORY_EXPLORER_ID) return []
  return wrap(STORY_NOTICE, NOTICE_TEXT).map((line) => paint(line, 'sky'))
}
const SHOWN_EVENTS = 5

const INCIDENT_SCENES: Readonly<Record<IncidentType, SceneId>> = {
  snake: 'snake',
  storm: 'storm',
  heatstroke: 'sun',
  battery: 'antenna',
  deadman: 'beacon',
}
const ALERT_SCENES: Readonly<Record<AlertType, SceneId>> = { snake: 'snake', storm: 'storm', heatstroke: 'sun' }
const CARD_SCENES: Readonly<Record<CardId, SceneId>> = {
  'health-check': 'flask',
  'camp-maintenance': 'solar',
  'expedition-select': 'backpack',
  'pack-check': 'backpack',
  'go-no-go': 'beacon',
  'raid-cockpit': 'rover',
}
const EVENT_TONES: Readonly<Record<MissionEvent['severity'], Tone>> = {
  info: 'sand',
  success: 'mint',
  warning: 'sun',
  critical: 'alert',
}

/** Scène de la situation : l'imprévu d'abord, puis l'étape du matin ou la phase. */
export function sceneForRun(run: RunState): SceneId {
  if (run.incident !== null) return INCIDENT_SCENES[run.incident.type]
  if (run.phase === 'outing') return 'rover'
  if (run.phase === 'day-over') return 'moon-tent'
  if (run.phase === 'mission-over') return 'helicopter'
  const alert = run.mission.activeAlert
  return alert === null ? CARD_SCENES[run.mission.currentCard] : ALERT_SCENES[alert.type]
}

/** Rappel que l'écriture est partagée : le site montre déjà le changement. L'adresse a sa ligne : un hôte long tient en 80 colonnes. */
export function liveOnSite(site: string): readonly string[] {
  return [paint('Le site l’affiche déjà en direct :', 'mint'), paint(`${site}/acces`, 'sky')]
}

/** Avis en tête du corps : vert si l'action passe, rouge sinon, coupé aux espaces (jamais tronqué). */
export function gameNotice(message: string, accepted: boolean): readonly string[] {
  return wrap(message, NOTICE_TEXT).map((line) => paint(line, accepted ? 'mint' : 'alert'))
}

function panel(account: Account, run: RunState): readonly string[] {
  const role = account.request.expeditionRole
  return [
    '',
    panelName(account),
    paint(fit(EXPEDITION_ROLE_LABELS[role], PANEL_TEXT_WIDTH), 'sky'),
    ...wrap(`Atout : ${ROLE_PERKS[role]}`, PANEL_TEXT_WIDTH).map((line) => paint(line, 'muted')),
    '',
    paint(`Jour ${run.day}/${run.totalDays}`, 'sun'),
    fit(stepTitle(run), PANEL_TEXT_WIDTH),
    '',
    scoreLine(run),
  ]
}

/** Consigne de QrX16 : celle du site pendant les étapes et la sortie, une phrase à lui le soir. */
function guidance(run: RunState): readonly string[] {
  if (run.phase === 'mission-over') return []
  const message = run.phase === 'day-over'
    ? 'Belle journée. Repose-toi : demain, la météo et le camp changent.'
    : getMascotGuidance(run.mission).message
  return [paint('[o_o] QrX16', 'mint'), ...wrap(`« ${message} »`, BODY_TEXT).map((line) => paint(line, 'sand')), '']
}

function events(run: RunState): readonly string[] {
  return run.mission.events.slice(0, SHOWN_EVENTS).flatMap((event) =>
    wrap(`• ${event.message}`, BODY_TEXT).map((line) => paint(line, EVENT_TONES[event.severity])),
  )
}

/** Journée d'un aventurier qui peut jouer : situation, consigne, état, commandes possibles, journal. */
function playView(site: string, number: number, account: Account, run: RunState, notice: readonly string[]): View {
  const path = `/aventurier/${number}/journee`
  const entries: readonly MenuEntry[] = availableActions(run).map((action) => ({ label: action.label, path, form: action.form }))
  return {
    subtitle: `${fit(clean(account.request.fullName), 30)} · Jour ${run.day}/${run.totalDays}`,
    panel: panel(account, run),
    scene: sceneForRun(run),
    body: [
      ...noticeBlock(notice),
      ...indent(guidance(run)),
      ...phaseLines(run),
      '',
      heading('Que faire maintenant'),
      ...indent(menuLines(site, entries)),
      '',
      heading('Derniers événements'),
      ...indent(events(run)),
      ...commandsFooter(site),
    ],
  }
}

/** Raison pour laquelle un dossier ne joue pas (encore). */
export function waitingReason(account: Account): string {
  if (account.status === 'closed') return 'Dossier fermé : cet aventurier ne joue plus.'
  if (account.status === 'rejected') return 'Dossier refusé : pas de journée à jouer.'
  if (account.status === 'paused') return 'Dossier en pause : pas de mission tant que le QG ne l’a pas repris puis validé.'
  return 'Dossier en attente du QG : pas de mission tant que le QG ne l’a pas validé.'
}

/** Dossier non actif : l'attente du QG et les décisions possibles. */
function waitingView(site: string, state: LifecycleState, account: Account, number: number, notice: readonly string[]): View {
  const decisions = decisionEntries(state, account, number)
  return {
    subtitle: `Aventurier n°${number} · journée`,
    panel: [
      '',
      panelName(account),
      paint(fit(STATUS_LABELS[account.status], PANEL_TEXT_WIDTH), 'sun'),
      '',
      ...wrap(waitingReason(account), PANEL_TEXT_WIDTH),
    ],
    scene: 'dish',
    body: [
      ...noticeBlock(notice),
      ...(decisions.length > 0 ? [heading('Décisions du QG'), ...indent(menuLines(site, decisions))] : []),
      ...commandsFooter(site),
    ],
  }
}

/** `/aventurier/<n>/journee` : la journée en cours, ou l'attente du QG si `run` est `null`. */
export function journeeView(
  site: string,
  state: LifecycleState,
  account: Account,
  run: RunState | null,
  notice: readonly string[] = [],
): View {
  const number = numberOf(state, account.id)
  const notices = [...storyNotice(account), ...notice]
  return run === null ? waitingView(site, state, account, number, notices) : playView(site, number, account, run, notices)
}
