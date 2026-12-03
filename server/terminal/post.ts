import type { IncomingMessage } from 'node:http'
import type { LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { HttpError } from '../http/respond.ts'
import type { LifecycleService } from '../lifecycle/routes.ts'
import { adminId, ERROR_MESSAGES, eventFromForm, requestFromForm } from './actions.ts'
import { paint } from './ansi.ts'
import { accountByNumber, actorName, numberOf, requireAccount } from './dossiers.ts'
import { dossierScreen } from './dossier.ts'
import { readForm } from './form.ts'
import { messageScreen } from './message.ts'

export type WriteService = Pick<LifecycleService, 'snapshot' | 'submit' | 'dispatch'>

export interface Rendered {
  readonly status: number
  readonly body: string
}

const APPLY_EXAMPLE = 'Exemple : curl -sL -d "nom=Ada Lovelace&role=science" .../postuler'
const DECIDE_EXAMPLE = 'Actions : examiner, valider, pause, reprendre, refuser (+ &motif=...)'

function refused(site: string, status: number, lines: readonly string[]): Rendered {
  return { status, body: messageScreen(site, 'Transmission refusée', lines) }
}

function confirmation(site: string, text: string): readonly string[] {
  return [paint(`✓ ${text}`, 'mint'), paint(`Le site l’affiche déjà en direct : ${site}/acces`, 'mint')]
}

function apply(site: string, service: WriteService, form: URLSearchParams): Rendered {
  const parsed = requestFromForm(form, service.snapshot().now)
  if ('errors' in parsed) return refused(site, 400, [...parsed.errors, '', APPLY_EXAMPLE])
  const accountId = service.submit(parsed.request)
  const { state } = service.snapshot()
  const account = requireAccount(state, accountId)
  const notice = confirmation(site, `Candidature reçue : dossier n°${numberOf(state, accountId)}, dans la file du QG.`)
  return { status: 201, body: dossierScreen(site, state, account, notice) }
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
  return { status: 200, body: dossierScreen(site, next, requireAccount(next, account.id), notice) }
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

/** Actions du terminal : candidater (`/postuler`) ou décider pour le QG (`/dossier/<n>`). `null` : pas d'action ici. */
export function handlePost(
  req: IncomingMessage,
  segments: readonly string[],
  site: string,
  service: WriteService,
): Promise<Rendered> | null {
  const [name, param, ...rest] = segments
  if (rest.length > 0) return null
  if (name === 'postuler' && param === undefined) return withForm(req, site, (form) => apply(site, service, form))
  if (name === 'dossier' && param !== undefined) {
    return withForm(req, site, (form) => decide(site, service, service.snapshot().state, param, form))
  }
  return null
}
