// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { DAY_MS } from '../../src/features/account-lifecycle/config.ts'
import { epochToIsoDate } from '../../src/features/account-lifecycle/format.ts'
import { parseState } from '../../src/features/account-lifecycle/state-schema.ts'
import type { Account, LifecycleEvent, LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { createRouter } from '../http/router.ts'
import { createEventHub } from '../http/sse.ts'
import { registerLifecycleRoutes } from '../lifecycle/routes.ts'
import { startTestServer } from '../testing/http-server.ts'
import { curlGet, curlPost } from '../testing/terminal-http.ts'
import { liveGame, liveService } from '../testing/terminal.ts'
import { createTerminal } from './handler.ts'

const ADMIN = 'staff-admin'

/** Le vrai serveur, réduit à ses deux clients : le terminal curl et l'API du site `/acces`, sur un seul service. */
async function startServer(): Promise<string> {
  const service = liveService()
  const terminal = createTerminal({ service, game: liveGame(), frameDelayMs: 0 })
  const router = createRouter()
  registerLifecycleRoutes(router, service, createEventHub())
  const server = await startTestServer(async (req, res) => {
    if (!(await terminal(req, res))) await router.handle(req, res)
  })
  return server.url
}

/** Ce que le site lit au chargement de `/acces`, passé par le même contrôle d'état que son client. */
async function webState(url: string): Promise<{ readonly state: LifecycleState; readonly now: number }> {
  const body = (await (await fetch(`${url}/api/lifecycle/state`)).json()) as { readonly state: unknown; readonly now: number }
  const state = parseState(body.state)
  if (state === null) throw new Error('État illisible pour le site')
  return { state, now: body.now }
}

async function webAccount(url: string, fullName: string): Promise<Account> {
  const account = (await webState(url)).state.accounts.find((candidate) => candidate.request.fullName === fullName)
  if (account === undefined) throw new Error(`${fullName} absent de /api/lifecycle/state`)
  return account
}

/** Un appel JSON du site, au nom de `userId` (la session de démo est l'identifiant du compte choisi). */
async function webPost(url: string, path: string, body: unknown, userId = ''): Promise<number> {
  const headers = { 'Content-Type': 'application/json', 'X-Demo-User': userId }
  return (await fetch(`${url}/api/lifecycle${path}`, { method: 'POST', headers, body: JSON.stringify(body) })).status
}

async function webDecide(url: string, accountId: string, event: LifecycleEvent): Promise<number> {
  return webPost(url, `/accounts/${accountId}/events`, { event }, ADMIN)
}

/** La demande en 3 étapes du site, telle que `RequestForm` l'envoie. */
async function webRequest(url: string, fullName: string, email: string): Promise<void> {
  const { now } = await webState(url)
  const request = {
    fullName,
    email,
    expeditionRole: 'explorer',
    missionStart: epochToIsoDate(now),
    missionEnd: epochToIsoDate(now + 10 * DAY_MS),
    equipment: ['gps-beacon'],
    motivation: 'Cartographier les dunes.',
  }
  expect(await webPost(url, '/requests', { request })).toBe(201)
}

describe('one account for the curl terminal and the /acces site', () => {
  it('turns a curl character into a lifecycle account, flagged and usable on the site', async () => {
    const url = await startServer()

    const created = await curlPost(`${url}/nouveau`, 'nom=Ada Lovelace&role=science&jours=7')
    expect(created.status).toBe(201)
    expect(created.text).toContain('Compte ada.lovelace : le même pour se connecter sur le site.')

    const ada = await webAccount(url, 'Ada Lovelace')
    expect(ada).toMatchObject({ status: 'active', login: 'ada.lovelace', request: { origin: 'terminal' } })
    expect(await webPost(url, `/accounts/${ada.id}/onboarding`, { stepId: 'profile' }, ada.id)).toBe(200)
    expect((await curlGet(`${url}/aventurier/4`)).text).toMatch(/Compte {4}ada\.lovelace/)
  })

  it('makes a site request a numbered adventurer who waits for the HQ, then plays once validated', async () => {
    const url = await startServer()
    await webRequest(url, 'Grace Hopper', 'grace@expedition.example')

    expect((await curlGet(`${url}/acces`)).text).toMatch(/ 4 +Grace Hopper +grace@\S+ +● En attente du QG +— +—\n/)
    const waiting = await curlPost(`${url}/aventurier/4/journee`, 'action=valider')
    expect(waiting.status).toBe(409)
    expect(waiting.text).toContain('pas de mission tant que le QG ne l’a pas validé')

    expect(await webDecide(url, (await webAccount(url, 'Grace Hopper')).id, { type: 'approve' })).toBe(200)
    expect((await curlGet(`${url}/equipe`)).text).toMatch(/ 4 +Grace Hopper +grace\.hopper +● Compte actif/)
    expect((await curlGet(`${url}/aventurier/4/journee`)).text).toContain('Jour 1/10')
  })

  it('shares the HQ decisions both ways', async () => {
    const url = await startServer()

    const refused = await curlPost(`${url}/aventurier/3`, 'action=refuser&motif=Dossier incomplet')
    expect(refused.status).toBe(200)
    expect(await webAccount(url, 'Noé Petit')).toMatchObject({ status: 'rejected' })

    expect(await webDecide(url, (await webAccount(url, 'Inès Roux')).id, { type: 'resume' })).toBe(200)
    expect((await curlGet(`${url}/aventurier/2`)).text).toContain("● En cours d'examen")
  })
})
