import type { IncomingMessage } from 'node:http'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { HttpError } from '../http/respond.ts'
import type { LifecycleService } from '../lifecycle/routes.ts'
import { adminId, ERROR_MESSAGES, eventFromForm } from './actions.ts'
import { paint } from './ansi.ts'
import { aventurierView } from './aventurier.ts'
import { accountByNumber, actorName, requireAccount } from './dossiers.ts'
import { readForm } from './form.ts'
import { messageView, withCommands } from './message.ts'
import type { View } from './view.ts'

export type WriteService = Pick<LifecycleService, 'snapshot' | 'submit' | 'dispatch'>

/** Réponse d'un écran : son statut HTTP et la vue à afficher (fixe ou animée). */
export interface Rendered {
  readonly status: number
  readonly view: View
}

const DECIDE_EXAMPLE = 'Actions : examiner, valider, pause, reprendre, refuser (+ &motif=...)'

function refused(site: string, status: number, lines: readonly string[]): Rendered {
  return { status, view: withCommands(messageView('Transmission refusée', lines), site) }
}

function confirmation(site: string, text: string): readonly string[] {
  return [paint(`✓ ${text}`, 'mint'), paint(`Le site l’affiche déjà en direct : ${site}/acces`, 'mint')]
}

function decide(site: string, service: WriteService, state: LifecycleState, param: string, form: URLSearchParams): Rendered {
  const account = accountByNumber(state, param)
  const event = eventFromForm(form)
  const admin = adminId(state)
  if (account === null || admin === null) return refused(site, 404, [ERROR_MESSAGES.not_found])
  if (event === null) return refused(site, 400, ['Action inconnue.', DECIDE_EXAMPLE])
  const result = service.dispatch(account.id, event, admin)
  if (!result.ok) return refused(site, result.error === 'invalid_transition' ? 409 : 400, [ERROR_MESSAGES[result.error]])
  const next = service.snapshot().state
  const notice = confirmation(site, `Décision « ${form.get('action')} » enregistrée par ${actorName(next, admin)}.`)
  return { status: 200, view: aventurierView(site, next, requireAccount(next, account.id), notice) }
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

/** Actions du terminal : décider pour le QG sur un dossier (`/aventurier/<n>`). `null` : pas d'action ici. */
export function handlePost(
  req: IncomingMessage,
  segments: readonly string[],
  site: string,
  service: WriteService,
): Promise<Rendered> | null {
  const [name, param, ...rest] = segments
  if (rest.length > 0 || name !== 'aventurier' || param === undefined) return null
  return withForm(req, site, (form) => decide(site, service, service.snapshot().state, param, form))
}
