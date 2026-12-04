import { accountHandle, terminalRequest } from '../../src/features/account-lifecycle/handle.ts'
import type { GameService } from '../game/service.ts'
import { adminId, ERROR_MESSAGES, requestFromForm } from './actions.ts'
import { numberOf, requireAccount } from './dossiers.ts'
import { gameNotice, journeeView, liveOnSite } from './journee.ts'
import { refused, type Rendered } from './message.ts'
import type { WriteService } from './post.ts'

/** Tient sur une ligne de l'encart (40 colonnes) : l'exemple reste copiable d'un bloc. */
const EXAMPLE = 'Exemple : nom=Ada&role=science&jours=7'
const ROLES_HELP = 'Rôles : exploration, medecine, logistique ou science.'
/** Le QG valide aussitôt : examen puis validation, au nom de l'administration. */
const AUTO_APPROVAL = [{ type: 'start_review' }, { type: 'approve' }] as const

/**
 * `POST /nouveau` : dépose le dossier (marqué « créé depuis le terminal »), le fait valider par le QG,
 * puis crée la partie au jour 1. Le compte est celui du cycle de vie : connectable tel quel sur `/acces`.
 * La partie est créée par `recommencer`, jamais par une action jouée à la place du joueur.
 */
export function recruit(site: string, lifecycle: WriteService, game: GameService, form: URLSearchParams): Rendered {
  const { state, now } = lifecycle.snapshot()
  const parsed = requestFromForm(form, now)
  if ('errors' in parsed) return refused(site, 400, ['Perso non créé.', ...parsed.errors, ROLES_HELP, EXAMPLE])
  const admin = adminId(state)
  if (admin === null) return refused(site, 409, [ERROR_MESSAGES.unknown_user])
  const accountId = lifecycle.submit(terminalRequest(parsed.request))
  for (const event of AUTO_APPROVAL) {
    const result = lifecycle.dispatch(accountId, event, admin)
    if (!result.ok) return refused(site, 409, ['Le QG n’a pas pu valider le perso.', ERROR_MESSAGES[result.error]])
  }
  const next = lifecycle.snapshot()
  const account = requireAccount(next.state, accountId)
  const { run } = game.play(account, { kind: 'recommencer' }, next.now)
  const notice = [
    ...gameNotice(`Perso créé : aventurier n°${numberOf(next.state, accountId)}, validé par le QG.`, true),
    ...gameNotice(`Compte ${accountHandle(account)} : le même pour se connecter sur le site.`, true),
    ...liveOnSite(site),
  ]
  return { status: 201, view: journeeView(site, next.state, account, run, notice) }
}
