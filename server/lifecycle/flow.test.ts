// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DAY_MS, HOUR_MS } from '../../src/features/account-lifecycle/config.ts'
import { epochToIsoDate } from '../../src/features/account-lifecycle/format.ts'
import { seedState } from '../../src/features/account-lifecycle/seed.ts'
import type {
  Account,
  AccountStatus,
  HistoryEntry,
  LifecycleState,
  Notification,
  NotificationKind,
} from '../../src/features/account-lifecycle/types.ts'
import { ADMIN, makeRequest } from '../../src/test/lifecycle-fixtures.ts'
import { start, type RunningServer } from '../main.ts'

/** Instantané renvoyé par l'API et diffusé sur le flux temps réel. */
interface Snapshot {
  readonly state: LifecycleState
  readonly now: number
  readonly accountId?: string
}

interface Reply {
  readonly status: number
  readonly body: Snapshot & { readonly error?: string }
}

const API = '/api/lifecycle'
const LOGIN = 'elise.fontaine'
const PAUSE_REASON = 'Certificat médical en attente'
const REQUEST = makeRequest({
  fullName: 'Élise Fontaine',
  // La validation refuse une mission commençant dans le passé : dates relatives à l'heure réelle.
  missionStart: epochToIsoDate(Date.now() + 2 * DAY_MS),
  missionEnd: epochToIsoDate(Date.now() + 90 * DAY_MS),
})
const SNAPSHOT_EVENT = /event: snapshot\ndata: (.+)\n\n/

let server: RunningServer
/** Compte suivi tout au long du parcours, créé par la première étape. */
let accountId = ''
/** Fermeture programmée par le membre, en heure de démo. */
let closeAt = 0

/** API publique : GET sans corps, sinon POST JSON au nom de `user` (en-tête `X-Demo-User`). */
async function call(path: string, body?: unknown, user = ''): Promise<Reply> {
  const init =
    body === undefined
      ? {}
      : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Demo-User': user }, body: JSON.stringify(body) }
  const response = await fetch(`${server.url}${API}${path}`, init)
  return { status: response.status, body: (await response.json()) as Snapshot }
}

function act(user: string, event: unknown): Promise<Reply> {
  return call(`/accounts/${accountId}/events`, { event }, user)
}

function advanceClock(ms: number): Promise<Reply> {
  return call('/clock', { advanceMs: ms }, ADMIN.id)
}

/** Réponse 200 attendue (un échec affiche le code d'erreur reçu) : renvoie l'instantané frais. */
async function accepted(reply: Promise<Reply>): Promise<Snapshot> {
  const { status, body } = await reply
  expect({ status, error: body.error }).toEqual({ status: 200, error: undefined })
  return body
}

function journeyAccount({ state }: Snapshot): Account {
  const account = state.accounts.find(({ id }) => id === accountId)
  if (account === undefined) throw new Error(`Compte ${accountId} absent de l'instantané`)
  return account
}

/** Statut du compte du parcours et dernière transition de son historique. */
function journeyStep(snapshot: Snapshot): { readonly status: AccountStatus; readonly last?: HistoryEntry } {
  const { status, history } = journeyAccount(snapshot)
  return { status, last: history.at(-1) }
}

function notices({ state }: Snapshot, kind: NotificationKind): readonly Notification[] {
  return state.notifications.filter((notice) => notice.accountId === accountId && notice.kind === kind)
}

/** Accumule le flux temps réel jusqu'au premier instantané diffusé ; sortir de la boucle referme le flux. */
async function nextPushedSnapshot(stream: Response): Promise<Snapshot> {
  const decoder = new TextDecoder()
  let text = ''
  for await (const chunk of stream.body!) {
    text += decoder.decode(chunk, { stream: true })
    const data = SNAPSHOT_EVENT.exec(text)?.[1]
    if (data !== undefined) return JSON.parse(data) as Snapshot
  }
  throw new Error(`Flux terminé sans instantané : ${text}`)
}

describe('Day 1 → last day, over the public HTTP API of the real server', () => {
  beforeAll(async () => {
    // Base en mémoire, port éphémère. L'intervalle d'échéances ne se déclenche pas pendant le test :
    // chaque mutation traite elle-même les rappels et fermetures dus à la nouvelle heure de démo.
    server = await start({ PORT: '0', HOST: '127.0.0.1', DATABASE_PATH: ':memory:', TICK_INTERVAL_MS: '3600000' })
  })

  afterAll(() => server.close())

  it('records the access request and pushes the new snapshot to live subscribers', async () => {
    const stream = await fetch(`${server.url}${API}/stream`)

    const { status, body } = await call('/requests', { request: REQUEST })
    accountId = String(body.accountId)
    const pushed = await nextPushedSnapshot(stream)

    expect(status).toBe(201)
    expect(journeyAccount(pushed)).toMatchObject({ status: 'submitted', request: REQUEST, login: null })
    expect(notices(pushed, 'request_received')).toEqual([expect.objectContaining({ to: [ADMIN.id] })])
  })

  it('lets an admin take the request over', async () => {
    const reviewed = await accepted(act(ADMIN.id, { type: 'start_review' }))

    expect(journeyStep(reviewed)).toMatchObject({ status: 'in_review', last: { actorId: ADMIN.id, from: 'submitted' } })
  })

  it.each([
    ['missing', 'invalid_request', { type: 'pause' }],
    ['blank', 'missing_reason', { type: 'pause', reason: '   ' }],
  ])('refuses a pause whose reason is %s (400 %s)', async (_case, error, event) => {
    expect(await act(ADMIN.id, event)).toEqual({ status: 400, body: { error } })
  })

  it('pauses the review with its reason, then resumes it', async () => {
    const paused = await accepted(act(ADMIN.id, { type: 'pause', reason: PAUSE_REASON }))
    const resumed = await accepted(act(ADMIN.id, { type: 'resume' }))

    expect(journeyStep(paused)).toMatchObject({ status: 'paused', last: { from: 'in_review', note: PAUSE_REASON } })
    expect(journeyStep(resumed)).toMatchObject({ status: 'in_review', last: { actorId: ADMIN.id, from: 'paused' } })
  })

  it.each([
    ['approve their own request', () => act(accountId, { type: 'approve' })],
    ['move the demo clock', () => call('/clock', { advanceMs: DAY_MS }, accountId)],
    ['reset the demo', () => call('/reset', {}, accountId)],
  ])('forbids the member to %s (403)', async (_action, attempt) => {
    expect(await attempt()).toEqual({ status: 403, body: { error: 'forbidden' } })
  })

  it('activates the account with a prenom.nom login and sends the activation recap', async () => {
    const activated = await accepted(act(ADMIN.id, { type: 'approve' }))

    expect(journeyStep(activated)).toMatchObject({ status: 'active', last: { actorId: ADMIN.id, from: 'in_review' } })
    expect(journeyAccount(activated).login).toBe(LOGIN)
    expect(notices(activated, 'activation_recap')).toEqual([
      expect.objectContaining({
        to: expect.arrayContaining([accountId, ADMIN.id]),
        lines: expect.arrayContaining([`Identifiant : ${LOGIN}`]),
      }),
    ])
  })

  it('lets the member schedule the closure: too soon is refused, then extended retention is kept', async () => {
    const { now } = (await call('/state')).body
    const schedule = (at: number) => act(accountId, { type: 'schedule_closure', closeAt: at, retention: 'extended' })

    expect(await schedule(now + 2 * DAY_MS)).toEqual({ status: 400, body: { error: 'closure_too_soon' } })
    closeAt = now + 4 * DAY_MS
    const scheduled = await accepted(schedule(closeAt))

    expect(journeyStep(scheduled)).toMatchObject({ status: 'closure_scheduled', last: { actorId: accountId } })
    expect(journeyAccount(scheduled).closure).toEqual({ closeAt, retention: 'extended', reminderSentAt: null })
  })

  it('sends the closure reminder once the demo clock reaches D-2', async () => {
    const reminded = await accepted(advanceClock(2 * DAY_MS + HOUR_MS))

    expect(journeyAccount(reminded)).toMatchObject({
      status: 'closure_scheduled',
      closure: { closeAt, reminderSentAt: expect.any(Number) },
    })
    expect(notices(reminded, 'closure_reminder')).toEqual([
      expect.objectContaining({ to: expect.arrayContaining([accountId, ADMIN.id]) }),
    ])
  })

  it('closes the account at the deadline and keeps its data for 365 days', async () => {
    const closedState = await accepted(advanceClock(2 * DAY_MS))
    const { closedAt, purgeAt } = journeyAccount(closedState)

    expect(journeyStep(closedState)).toMatchObject({ status: 'closed', last: { actorId: 'system' } })
    expect(closedAt).toBeGreaterThanOrEqual(closeAt)
    expect(purgeAt).toBe(Number(closedAt) + 365 * DAY_MS)
    expect(notices(closedState, 'account_closed')).toHaveLength(1)
  })

  it('lets the admin reset the demo: rehearsal accounts gone, demo back at the present, pushed live', async () => {
    const stream = await fetch(`${server.url}${API}/stream`)

    const { state } = await accepted(call('/reset', {}, ADMIN.id))
    const pushed = await nextPushedSnapshot(stream)

    expect(state.accounts.map(({ id }) => id)).toEqual(seedState(0).accounts.map(({ id }) => id))
    expect(state.clockOffsetMs).toBe(0)
    expect(pushed.state).toEqual(state)
  })
})
