import type { IncomingMessage } from 'node:http'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { parseGameAction, parseHqAction } from '../game/play.ts'
import type { GameService } from '../game/service.ts'
import { HttpError } from '../http/respond.ts'
import type { LifecycleService } from '../lifecycle/routes.ts'
import { adminId, ERROR_MESSAGES, eventFromForm } from './actions.ts'
import { paint } from './ansi.ts'
import { aventurierView } from './aventurier.ts'
import { accountByNumber, actorName, requireAccount } from './dossiers.ts'
import { readForm } from './form.ts'
import { gameNotice, journeeView, waitingReason } from './journee.ts'
import { refused, type Rendered } from './message.ts'
import { canPlay } from './progress.ts'
import { qgView } from './qg.ts'
import { recruit } from './recruit.ts'

export type WriteService = Pick<LifecycleService, 'snapshot' | 'submit' | 'dispatch'>
export type { Rendered } from './message.ts'

/** Ce dont les actions du terminal ont besoin : le cycle de vie des comptes et les parties. */
export interface PostDeps {
  readonly service: WriteService
  readonly game: GameService
}

const DECIDE_EXAMPLE = 'Actions : examiner, valider, pause, reprendre, refuser (+ &motif=...)'

function confirmation(site: string, text: string): readonly string[] {
  return [paint(`✓ ${text}`, 'mint'), paint(`Le site l’affiche déjà en direct : ${site}/acces`, 'mint')]
}

function decide(site: string, { service, game }: PostDeps, state: LifecycleState, param: string, form: URLSearchParams): Rendered {
  const account = accountByNumber(state, param)
  const event = eventFromForm(form)
  const admin = adminId(state)
  if (account === null || admin === null) return refused(site, 404, [ERROR_MESSAGES.not_found])
  if (event === null) return refused(site, 400, ['Action inconnue.', DECIDE_EXAMPLE])
  const result = service.dispatch(account.id, event, admin)
  if (!result.ok) return refused(site, result.error === 'invalid_transition' ? 409 : 400, [ERROR_MESSAGES[result.error]])
  const next = service.snapshot().state
  const notice = confirmation(site, `Décision « ${form.get('action')} » enregistrée par ${actorName(next, admin)}.`)
  return { status: 200, view: aventurierView(site, next, requireAccount(next, account.id), notice, game.find(account.id)) }
}

/**
 * Une action de jeu sur la journée : 200 si elle passe, 409 si elle est refusée (ou si le dossier ne joue pas),
 * 400 si la commande est illisible. L'écran montre toujours les commandes possibles.
 */
function play(site: string, { service, game }: PostDeps, param: string, form: URLSearchParams): Rendered {
  const { state, now } = service.snapshot()
  const account = accountByNumber(state, param)
  if (account === null) return refused(site, 404, [ERROR_MESSAGES.not_found])
  if (!canPlay(account.status)) {
    return { status: 409, view: journeeView(site, state, account, null, gameNotice(waitingReason(account), false)) }
  }
  const action = parseGameAction(form)
  if ('error' in action) {
    const run = game.find(account.id) ?? game.preview(account, now)
    return { status: 400, view: journeeView(site, state, account, run, gameNotice(`Commande inconnue. Exemple : ${action.error}`, false)) }
  }
  const result = game.play(account, action, now)
  const notice = gameNotice(result.message, result.accepted)
  return { status: result.accepted ? 200 : 409, view: journeeView(site, state, account, result.run, notice) }
}

/** Intervention du QG (`POST /qg`) : 404 sans partie, 409 si refusée, 200 sinon ; toujours la salle du QG. */
function intervene(site: string, { service, game }: PostDeps, form: URLSearchParams): Rendered {
  const { state, now } = service.snapshot()
  const parsed = parseHqAction(form)
  const room = (status: number, message: string, accepted: boolean): Rendered => ({
    status,
    view: qgView(site, state, game.all(), gameNotice(message, accepted)),
  })
  if ('error' in parsed) return room(400, `Commande inconnue. Exemple : ${parsed.error}`, false)
  const account = accountByNumber(state, parsed.number)
  const result = account === null ? null : game.hq(account.id, parsed.action, now)
  if (result === null) return room(404, `Aucune partie pour l’aventurier n°${parsed.number}.`, false)
  return room(result.accepted ? 200 : 409, `Aventurier n°${parsed.number} : ${result.message}`, result.accepted)
}

/** Lit le formulaire puis agit ; un formulaire illisible devient un refus lisible au terminal. */
async function withForm(req: IncomingMessage, site: string, act: (form: URLSearchParams) => Rendered): Promise<Rendered> {
  try {
    return act(await readForm(req))
  } catch (error) {
    if (error instanceof HttpError) return refused(site, error.status, [error.message])
    throw error
  }
}

/** L'action désignée par le chemin, ou `null` si ce chemin n'accepte pas d'écriture. */
function actionFor(segments: readonly string[], site: string, deps: PostDeps): ((form: URLSearchParams) => Rendered) | null {
  const [name, param, sub, ...rest] = segments
  if (rest.length > 0) return null
  if (param === undefined && name === 'nouveau') return (form) => recruit(site, deps.service, deps.game, form)
  if (param === undefined && name === 'qg') return (form) => intervene(site, deps, form)
  if (name !== 'aventurier' || param === undefined) return null
  if (sub === undefined) return (form) => decide(site, deps, deps.service.snapshot().state, param, form)
  return sub === 'journee' ? (form) => play(site, deps, param, form) : null
}

/**
 * Actions du terminal : créer un perso (`/nouveau`), décider pour le QG (`/aventurier/<n>`),
 * jouer la journée (`/aventurier/<n>/journee`), intervenir depuis le QG (`/qg`). `null` : pas d'action ici.
 */
export function handlePost(req: IncomingMessage, segments: readonly string[], site: string, deps: PostDeps): Promise<Rendered> | null {
  const act = actionFor(segments, site, deps)
  return act === null ? null : withForm(req, site, act)
}
