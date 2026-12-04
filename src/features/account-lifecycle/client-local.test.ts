import { describe, expect, it, vi } from 'vitest'
import { ADMIN, LEAD, NOW, makeAccount, makeRequest, makeState } from '../../test/lifecycle-fixtures.ts'
import { ClientError } from './client.ts'
import type { LifecycleClient, LifecycleSnapshot } from './client.ts'
import { createLocalClient } from './client-local.ts'
import { DAY_MS, TICK_INTERVAL_MS } from './config.ts'
import { resetDemo } from './engine.ts'
import { exportDocumentOf } from './export.ts'
import type { IdSource } from './engine.ts'
import { createMemoryStore } from './store.ts'
import type { AccessRequest, LifecycleEvent, LifecycleState } from './types.ts'

const MEMBER = 'account-1'
const ACTIVE = 'account-2'
const CLOSE_AT = NOW + 10 * DAY_MS

const START_REVIEW: LifecycleEvent = { type: 'start_review' }
const APPROVE: LifecycleEvent = { type: 'approve' }
const SCHEDULE: LifecycleEvent = { type: 'schedule_closure', closeAt: CLOSE_AT, retention: 'standard' }

function counter(): IdSource {
  let count = 0
  return { next: () => `id-${++count}` }
}

function setup(initial: LifecycleState = makeState({ accounts: [] }), realNow = NOW) {
  const store = createMemoryStore(initial)
  const client = createLocalClient({ store, ids: counter(), realNow: () => realNow })
  return { store, client }
}

function accountOf(state: LifecycleState, id: string) {
  return state.accounts.find((account) => account.id === id)
}

describe('createLocalClient : parcours complet', () => {
  it('suit la demande, la prise en charge, la validation, la prise en main, la fermeture et le rappel', async () => {
    const { store, client } = setup()
    const seen: number[] = []
    const unsubscribe = client.subscribe((snapshot) => seen.push(snapshot.now))

    const accountId = await client.submitRequest(makeRequest())
    expect(accountOf(store.getState(), accountId)?.status).toBe('submitted')

    await client.dispatch(ADMIN.id, accountId, START_REVIEW)
    await client.dispatch(ADMIN.id, accountId, APPROVE)
    expect(accountOf(store.getState(), accountId)?.status).toBe('active')

    await client.completeOnboarding(accountId, accountId, 'profile')
    expect(accountOf(store.getState(), accountId)?.onboardingDone).toEqual(['profile'])

    await client.dispatch(accountId, accountId, SCHEDULE)
    expect(accountOf(store.getState(), accountId)?.status).toBe('closure_scheduled')

    await client.advanceClock(ADMIN.id, 8 * DAY_MS)
    const reminded = store.getState()
    expect(accountOf(reminded, accountId)?.closure?.reminderSentAt).toBe(NOW + 8 * DAY_MS)
    expect(reminded.notifications.filter((item) => item.kind === 'closure_reminder')).toHaveLength(1)

    await client.advanceClock(ADMIN.id, 3 * DAY_MS)
    expect(accountOf(store.getState(), accountId)?.status).toBe('closed')

    await client.resetClock(ADMIN.id)
    const loaded = await client.load()
    expect(loaded).toEqual({ state: store.getState(), now: NOW })
    expect(loaded.state.clockOffsetMs).toBe(0)
    expect(seen).toHaveLength(8)
    expect(seen.at(-1)).toBe(NOW)

    unsubscribe()
    await client.resetClock(ADMIN.id)
    expect(seen).toHaveLength(8)
  })

  it('remet la démo à neuf à l’heure réelle : comptes de répétition effacés, horloge au présent, abonnés prévenus', async () => {
    const { store, client } = setup(makeState({ accounts: [makeAccount()], clockOffsetMs: DAY_MS }))
    const listener = vi.fn<(snapshot: LifecycleSnapshot) => void>()
    client.subscribe(listener)
    await client.resetDemo(ADMIN.id)
    const fresh = resetDemo(counter(), NOW)
    expect(store.getState()).toEqual(fresh)
    expect(listener).toHaveBeenCalledExactlyOnceWith({ state: fresh, now: NOW })
  })

  it('diffuse à chaque abonné un instantané daté de l’horloge décalée', async () => {
    const { client } = setup()
    const listener = vi.fn<(snapshot: LifecycleSnapshot) => void>()
    client.subscribe(listener)
    await client.advanceClock(ADMIN.id, DAY_MS)
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ now: NOW + DAY_MS }))
  })
})

describe('createLocalClient : export des données', () => {
  it('construit le document du membre à l’heure de démo, comme le serveur, sans toucher au store', async () => {
    const state = makeState({ clockOffsetMs: DAY_MS })
    const { store, client } = setup(state)
    await expect(client.exportMyData(MEMBER)).resolves.toEqual(exportDocumentOf(makeAccount(), [], NOW + DAY_MS))
    expect(store.getState()).toBe(state)
  })
})

describe('createLocalClient : échéances au chargement', () => {
  const leaving = makeState({
    accounts: [
      makeAccount({
        id: ACTIVE,
        status: 'closure_scheduled',
        login: 'lea.martin',
        closure: { closeAt: CLOSE_AT, retention: 'standard', reminderSentAt: null },
      }),
    ],
  })

  it('traite les échéances passées dès le chargement, comme le tick périodique du serveur', async () => {
    const { store, client } = setup(leaving, CLOSE_AT)
    const { state, now } = await client.load()
    expect(now).toBe(CLOSE_AT)
    expect(accountOf(state, ACTIVE)?.status).toBe('closed')
    expect(state.notifications.map((notification) => notification.kind)).toEqual(['closure_reminder', 'account_closed'])
    expect(store.getState()).toBe(state)
  })

  it('ne réécrit pas l’état au chargement quand rien n’est dû', async () => {
    const { store, client } = setup(leaving)
    const listener = vi.fn<(snapshot: LifecycleSnapshot) => void>()
    client.subscribe(listener)
    expect((await client.load()).state).toBe(leaving)
    expect(store.getState()).toBe(leaving)
    expect(listener).not.toHaveBeenCalled()
  })
})

describe('createLocalClient : tick périodique', () => {
  const leaving = makeState({
    accounts: [
      makeAccount({
        id: ACTIVE,
        status: 'closure_scheduled',
        closure: { closeAt: CLOSE_AT, retention: 'standard', reminderSentAt: null },
      }),
    ],
  })

  function ticking(initial: LifecycleState = leaving) {
    const clock = { now: NOW }
    const store = createMemoryStore(initial)
    const stop = vi.fn<() => void>()
    const schedule = vi.fn<(run: () => void, periodMs: number) => () => void>(() => stop)
    const client = createLocalClient({ store, ids: counter(), realNow: () => clock.now, schedule })
    const tick = () => schedule.mock.calls[0]?.[0]()
    return { clock, store, stop, schedule, client, tick }
  }

  it('démarre au premier abonné toutes les 15 s et s’arrête au dernier', () => {
    const { schedule, stop, client } = ticking()
    expect(schedule).not.toHaveBeenCalled()
    const first = client.subscribe(vi.fn())
    const second = client.subscribe(vi.fn())
    expect(schedule).toHaveBeenCalledExactlyOnceWith(expect.any(Function), TICK_INTERVAL_MS)
    expect(TICK_INTERVAL_MS).toBe(15_000)
    first()
    expect(stop).not.toHaveBeenCalled()
    second()
    expect(stop).toHaveBeenCalledOnce()
  })

  it('ne compte un désabonnement qu’une fois et redémarre au réabonnement', () => {
    const { schedule, stop, client } = ticking()
    const first = client.subscribe(vi.fn())
    const second = client.subscribe(vi.fn())
    first()
    first()
    expect(stop).not.toHaveBeenCalled()
    second()
    expect(stop).toHaveBeenCalledOnce()
    client.subscribe(vi.fn())
    expect(schedule).toHaveBeenCalledTimes(2)
  })

  it('traite un rappel puis une fermeture sans aucune action, et prévient les abonnés', () => {
    const { clock, store, client, tick } = ticking()
    const listener = vi.fn<(snapshot: LifecycleSnapshot) => void>()
    client.subscribe(listener)
    clock.now = CLOSE_AT - DAY_MS
    tick()
    expect(accountOf(store.getState(), ACTIVE)?.closure?.reminderSentAt).toBe(CLOSE_AT - DAY_MS)
    expect(store.getState().notifications.map((item) => item.kind)).toEqual(['closure_reminder'])
    clock.now = CLOSE_AT
    tick()
    expect(accountOf(store.getState(), ACTIVE)?.status).toBe('closed')
    expect(store.getState().notifications.map((item) => item.kind)).toEqual(['closure_reminder', 'account_closed'])
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('n’écrit ni ne diffuse rien quand rien n’est dû', () => {
    const { store, client, tick } = ticking()
    const listener = vi.fn<(snapshot: LifecycleSnapshot) => void>()
    client.subscribe(listener)
    tick()
    expect(store.getState()).toBe(leaving)
    expect(listener).not.toHaveBeenCalled()
  })

  it('est idempotent : deux onglets qui tickent ensemble ne rejouent rien', () => {
    const { clock, store, client, tick } = ticking()
    const runs: (() => void)[] = []
    const other = createLocalClient({
      store,
      ids: counter(),
      realNow: () => clock.now,
      schedule: (run) => {
        runs.push(run)
        return vi.fn<() => void>()
      },
    })
    const listener = vi.fn<(snapshot: LifecycleSnapshot) => void>()
    client.subscribe(listener)
    other.subscribe(vi.fn())
    clock.now = CLOSE_AT
    tick()
    const settled = store.getState()
    runs[0]?.()
    tick()
    expect(store.getState()).toBe(settled)
    expect(accountOf(settled, ACTIVE)?.status).toBe('closed')
    expect(settled.notifications.map((item) => item.kind)).toEqual(['closure_reminder', 'account_closed'])
    expect(listener).toHaveBeenCalledOnce()
  })

  it('utilise un vrai minuteur par défaut, arrêté au dernier désabonnement', () => {
    vi.useFakeTimers()
    try {
      const { store, client } = setup(leaving, CLOSE_AT)
      const unsubscribe = client.subscribe(vi.fn())
      vi.advanceTimersByTime(TICK_INTERVAL_MS)
      expect(accountOf(store.getState(), ACTIVE)?.status).toBe('closed')
      unsubscribe()
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('createLocalClient : erreurs identiques à l’API', () => {
  const base = makeState({
    accounts: [makeAccount(), makeAccount({ id: ACTIVE, status: 'active', login: 'lea.martin' })],
  })
  const badRequest: AccessRequest = makeRequest({ fullName: '' })

  const cases: readonly (readonly [string, (client: LifecycleClient) => Promise<unknown>, number, string])[] = [
    ['demande invalide', (c) => c.submitRequest(badRequest), 400, 'invalid_request'],
    ['événement : utilisateur inconnu', (c) => c.dispatch('nobody', MEMBER, START_REVIEW), 401, 'unknown_user'],
    ['événement : rôle insuffisant', (c) => c.dispatch(LEAD.id, MEMBER, START_REVIEW), 403, 'forbidden'],
    ['événement : compte introuvable', (c) => c.dispatch(ADMIN.id, 'ghost', START_REVIEW), 404, 'not_found'],
    ['événement : transition impossible', (c) => c.dispatch(ADMIN.id, MEMBER, { type: 'resume' }), 409, 'invalid_transition'],
    [
      'événement : motif manquant',
      (c) => c.dispatch(ADMIN.id, MEMBER, { type: 'pause', reason: ' ' }),
      400,
      'missing_reason',
    ],
    [
      'événement : fermeture trop proche',
      (c) => c.dispatch(ACTIVE, ACTIVE, { type: 'schedule_closure', closeAt: NOW + DAY_MS, retention: 'standard' }),
      400,
      'closure_too_soon',
    ],
    ['prise en main : pas le titulaire', (c) => c.completeOnboarding(ADMIN.id, ACTIVE, 'profile'), 403, 'forbidden'],
    ['prise en main : compte non actif', (c) => c.completeOnboarding(MEMBER, MEMBER, 'profile'), 409, 'invalid_transition'],
    ['horloge : utilisateur inconnu', (c) => c.advanceClock('nobody', DAY_MS), 401, 'unknown_user'],
    ['horloge : réservée à l’admin', (c) => c.advanceClock(LEAD.id, DAY_MS), 403, 'forbidden'],
    ['horloge : durée nulle', (c) => c.advanceClock(ADMIN.id, 0), 400, 'invalid_request'],
    ['horloge : durée non finie', (c) => c.advanceClock(ADMIN.id, Number.NaN), 400, 'invalid_request'],
    ['horloge : durée excessive', (c) => c.advanceClock(ADMIN.id, 31 * DAY_MS), 400, 'invalid_request'],
    ['remise à zéro : utilisateur inconnu', (c) => c.resetClock('nobody'), 401, 'unknown_user'],
    ['remise à zéro : réservée à l’admin', (c) => c.resetClock(ACTIVE), 403, 'forbidden'],
    ['démo : utilisateur inconnu', (c) => c.resetDemo('nobody'), 401, 'unknown_user'],
    ['démo : réservée à l’admin', (c) => c.resetDemo(LEAD.id), 403, 'forbidden'],
    ['export : utilisateur inconnu', (c) => c.exportMyData('nobody'), 401, 'unknown_user'],
    ['export : membre du QG, sans compte', (c) => c.exportMyData(ADMIN.id), 404, 'not_found'],
  ]

  it.each(cases)('%s', async (_label, action, status, code) => {
    const { store, client } = setup(base)
    const listener = vi.fn<(snapshot: LifecycleSnapshot) => void>()
    client.subscribe(listener)
    const failure: unknown = await action(client).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(ClientError)
    expect(failure).toMatchObject({ status, code })
    expect(store.getState()).toBe(base)
    expect(listener).not.toHaveBeenCalled()
  })
})
