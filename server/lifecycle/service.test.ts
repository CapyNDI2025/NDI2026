// @vitest-environment node
import type { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DAY_MS, REMINDER_BEFORE_MS } from '../../src/features/account-lifecycle/config.ts'
import { bootstrapState, resetDemo, type IdSource } from '../../src/features/account-lifecycle/engine.ts'
import { exportDocumentOf } from '../../src/features/account-lifecycle/export.ts'
import { seedState } from '../../src/features/account-lifecycle/seed.ts'
import type { Account, LifecycleEvent, LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { ADMIN, LEAD, makeAccount, makeRequest, makeState, NOW } from '../../src/test/lifecycle-fixtures.ts'
import { openDatabase } from '../db/database.ts'
import type { EventHub } from '../http/sse.ts'
import { createLifecycleRepository, type LifecycleRepository } from './repository.ts'
import { createLifecycleService } from './service.ts'

type Service = ReturnType<typeof createLifecycleService>

const CLOSE_AT = NOW + 10 * DAY_MS
const SUBMITTED = makeAccount()
const ACTIVE = makeAccount({ id: 'account-2', status: 'active', login: 'lea.martin' })
const SCHEDULED = makeAccount({
  id: 'account-3',
  status: 'closure_scheduled',
  login: 'noe.petit',
  closure: { closeAt: CLOSE_AT, retention: 'standard', reminderSentAt: null },
})
/** Horloge de démo déjà avancée d'un jour : chaque instant attendu vaut l'heure réelle + `DAY_MS`. */
const BASE = makeState({ accounts: [SUBMITTED, ACTIVE, SCHEDULED], clockOffsetMs: DAY_MS })
const START_REVIEW: LifecycleEvent = { type: 'start_review' }

let db: DatabaseSync
let realNow = NOW

beforeEach(() => {
  db = openDatabase(':memory:')
  realNow = NOW
})

afterEach(() => {
  db.close()
})

/** Identifiants prévisibles : `id-1`, `id-2`… */
function sequence(): IdSource {
  let issued = 0
  return {
    next: () => {
      issued += 1
      return `id-${issued}`
    },
  }
}

/** Service branché sur un vrai dépôt SQLite ; `initial` est écrit en base avant le démarrage (`null` : rien). */
function start(initial: LifecycleState | null = BASE) {
  const repository = createLifecycleRepository(db)
  if (initial !== null) repository.save(initial)
  return boot(repository)
}

/** Démarre le service sur `repository`, sauvegardes espionnées et diffusions capturées. */
function boot(repository: LifecycleRepository) {
  const save = vi.spyOn(repository, 'save')
  const broadcast = vi.fn<EventHub['broadcast']>()
  const hub: EventHub = { connect: () => undefined, broadcast, size: () => 0, close: () => undefined }
  const service = createLifecycleService({ repository, hub, ids: sequence(), realNow: () => realNow })
  return { repository, save, broadcast, service }
}

type Harness = ReturnType<typeof start>

/** Le dépôt relit les notifications triées par date : c'est l'ordre attendu après un redémarrage. */
function byTime(state: LifecycleState): LifecycleState {
  return { ...state, notifications: state.notifications.toSorted((a, b) => a.at - b.at) }
}

function accountOf(state: LifecycleState, id: string): Account | undefined {
  return state.accounts.find((account) => account.id === id)
}

function lastKind(state: LifecycleState): string | undefined {
  return state.notifications.at(-1)?.kind
}

/** Chaque changement est sauvegardé tel qu'en mémoire, puis diffusé avec l'instantané courant. */
function expectCommitted({ service, repository, save, broadcast }: Harness, times = 1): void {
  const snapshot = service.snapshot()
  expect(save).toHaveBeenCalledTimes(times)
  expect(repository.load()).toEqual(snapshot.state)
  expect(broadcast).toHaveBeenCalledTimes(times)
  expect(broadcast).toHaveBeenLastCalledWith('snapshot', snapshot)
}

/** Mémoire et base toujours sur `BASE`, rien de diffusé (que la sauvegarde ait été tentée ou non). */
function expectAtBase({ service, repository, broadcast }: Harness): void {
  expect(service.snapshot().state).toEqual(BASE)
  expect(repository.load()).toEqual(BASE)
  expect(broadcast).not.toHaveBeenCalled()
}

function expectUntouched(harness: Harness): void {
  expectAtBase(harness)
  expect(harness.save).not.toHaveBeenCalled()
}

function failNextSave(harness: Harness, message: string): void {
  harness.save.mockImplementationOnce(() => {
    throw new Error(message)
  })
}

describe('createLifecycleService — démarrage', () => {
  it('amorce les données de démo sur une base vide, les sauvegarde et ne diffuse rien', () => {
    const { service, repository, save, broadcast } = start(null)
    const seeded = bootstrapState(seedState(NOW), sequence(), NOW)
    expect(service.snapshot()).toEqual({ state: seeded, now: NOW })
    expect(save).toHaveBeenCalledExactlyOnceWith(seeded)
    expect(repository.load()).toEqual(byTime(seeded))
    expect(broadcast).not.toHaveBeenCalled()
  })

  it('relit la base au redémarrage sans rien réamorcer', () => {
    const harness = start()
    expect(harness.service.snapshot()).toEqual({ state: BASE, now: NOW + DAY_MS })
    expectUntouched(harness)
  })

  it('refuse de démarrer sur une base invalide, sans réamorcer ni rien modifier', () => {
    const repository = createLifecycleRepository(db)
    repository.save(BASE)
    db.prepare('UPDATE lifecycle_accounts SET data = ? WHERE id = ?').run('{', ACTIVE.id)
    const accountRows = () => db.prepare('SELECT id, data FROM lifecycle_accounts ORDER BY rowid').all()
    const before = accountRows()
    const save = vi.spyOn(repository, 'save')
    expect(() => boot(repository)).toThrow(/lifecycle_accounts, ligne « account-2 » : JSON illisible/)
    expect(save).not.toHaveBeenCalled()
    expect(accountRows()).toEqual(before)
  })

  it('retrouve après un redémarrage chaque changement sauvegardé', () => {
    const first = start(null).service
    first.submit(makeRequest({ fullName: 'Inès Roux' }))
    first.advanceClock(ADMIN.id, DAY_MS)
    const restarted = start(null).service
    expect(restarted.snapshot()).toEqual({ ...first.snapshot(), state: byTime(first.snapshot().state) })
  })
})

interface SuccessCase {
  readonly name: string
  readonly act: (service: Service) => unknown
  readonly returns: unknown
  readonly read: (state: LifecycleState) => unknown
  readonly expected: unknown
}

const SUCCESSES: readonly SuccessCase[] = [
  {
    name: 'submit',
    act: (service) => service.submit(makeRequest({ fullName: 'Inès Roux' })),
    returns: 'id-1',
    read: (state) => accountOf(state, 'id-1')?.createdAt,
    expected: NOW + DAY_MS,
  },
  {
    name: 'dispatch',
    act: (service) => service.dispatch(SUBMITTED.id, START_REVIEW, ADMIN.id),
    returns: { ok: true },
    read: (state) => accountOf(state, SUBMITTED.id)?.status,
    expected: 'in_review',
  },
  {
    name: 'completeOnboarding',
    act: (service) => service.completeOnboarding(ACTIVE.id, 'profile', ACTIVE.id),
    returns: { ok: true },
    read: (state) => accountOf(state, ACTIVE.id)?.onboardingDone,
    expected: ['profile'],
  },
  {
    name: 'advanceClock',
    act: (service) => service.advanceClock(ADMIN.id, DAY_MS),
    returns: { ok: true },
    read: (state) => state.clockOffsetMs,
    expected: 2 * DAY_MS,
  },
  {
    name: 'resetClock',
    act: (service) => service.resetClock(ADMIN.id),
    returns: { ok: true },
    read: (state) => state.clockOffsetMs,
    expected: 0,
  },
]

const BLANK_PAUSE: LifecycleEvent = { type: 'pause', reason: '  ' }
const EARLY_CLOSURE: LifecycleEvent = { type: 'schedule_closure', closeAt: NOW, retention: 'standard' }

const FAILURES: readonly (readonly [string, (service: Service) => unknown, string])[] = [
  ['dispatch par un inconnu', (s) => s.dispatch(SUBMITTED.id, START_REVIEW, 'stranger'), 'unknown_user'],
  ['dispatch sur un compte absent', (s) => s.dispatch('missing', START_REVIEW, ADMIN.id), 'not_found'],
  ['dispatch réservé à l’admin', (s) => s.dispatch(SUBMITTED.id, START_REVIEW, LEAD.id), 'forbidden'],
  ['dispatch hors transition', (s) => s.dispatch(ACTIVE.id, START_REVIEW, ADMIN.id), 'invalid_transition'],
  ['dispatch sans motif', (s) => s.dispatch(SUBMITTED.id, BLANK_PAUSE, ADMIN.id), 'missing_reason'],
  ['fermeture trop proche', (s) => s.dispatch(ACTIVE.id, EARLY_CLOSURE, ACTIVE.id), 'closure_too_soon'],
  ['onboarding d’un autre compte', (s) => s.completeOnboarding(ACTIVE.id, 'profile', ADMIN.id), 'forbidden'],
  ['onboarding non activé', (s) => s.completeOnboarding(SUBMITTED.id, 'profile', SUBMITTED.id), 'invalid_transition'],
  ['horloge avancée par un inconnu', (s) => s.advanceClock('stranger', DAY_MS), 'unknown_user'],
  ['horloge avancée par le chef de mission', (s) => s.advanceClock(LEAD.id, DAY_MS), 'forbidden'],
  ['horloge avancée par un membre', (s) => s.advanceClock(ACTIVE.id, DAY_MS), 'forbidden'],
  ['horloge remise par un inconnu', (s) => s.resetClock('stranger'), 'unknown_user'],
  ['horloge remise par le chef de mission', (s) => s.resetClock(LEAD.id), 'forbidden'],
  ['démo réinitialisée par un inconnu', (s) => s.resetDemo('stranger'), 'unknown_user'],
  ['démo réinitialisée par le chef de mission', (s) => s.resetDemo(LEAD.id), 'forbidden'],
  ['démo réinitialisée par un membre', (s) => s.resetDemo(ACTIVE.id), 'forbidden'],
  ['export des données par l’administrateur', (s) => s.exportData(ACTIVE.id, ADMIN.id), 'forbidden'],
]

describe('createLifecycleService — mutations', () => {
  it.each(SUCCESSES)('$name applique le moteur à l’heure de démo, sauvegarde et diffuse', (scenario) => {
    const harness = start()
    expect(scenario.act(harness.service)).toEqual(scenario.returns)
    expect(scenario.read(harness.service.snapshot().state)).toEqual(scenario.expected)
    expectCommitted(harness)
  })

  it.each(FAILURES)('%s : échec sans sauvegarde ni diffusion', (_label, act, error) => {
    const harness = start()
    expect(act(harness.service)).toEqual({ ok: false, error })
    expectUntouched(harness)
  })

  it('traite les échéances rendues dues par l’horloge dans la même diffusion', () => {
    const harness = start()
    expect(harness.service.advanceClock(ADMIN.id, 10 * DAY_MS)).toEqual({ ok: true })
    const { state } = harness.service.snapshot()
    expect(accountOf(state, SCHEDULED.id)?.status).toBe('closed')
    expect(state.notifications.map((note) => note.kind)).toEqual(['closure_reminder', 'account_closed'])
    expectCommitted(harness)
  })

  it('remet la démo à neuf à l’heure réelle (comptes de répétition effacés, horloge au présent), sauvegarde et diffuse', () => {
    const { service, repository, save, broadcast } = start()
    const fresh = { state: resetDemo(sequence(), NOW), now: NOW }
    expect(service.resetDemo(ADMIN.id)).toEqual({ ok: true })
    expect(service.snapshot()).toEqual(fresh)
    expect(accountOf(fresh.state, SUBMITTED.id)).toBeUndefined()
    expect(save).toHaveBeenCalledOnce()
    expect(repository.load()).toEqual(byTime(fresh.state))
    expect(broadcast).toHaveBeenCalledExactlyOnceWith('snapshot', fresh)
  })

  it('sauvegarde et diffuse aussi une mutation acceptée sans effet', () => {
    const harness = start()
    harness.service.resetClock(ADMIN.id)
    expect(harness.service.resetClock(ADMIN.id)).toEqual({ ok: true })
    expectCommitted(harness, 2)
  })

  it('garde la mémoire alignée sur la base si la sauvegarde échoue', () => {
    const harness = start()
    failNextSave(harness, 'disque plein')
    expect(() => harness.service.dispatch(SUBMITTED.id, START_REVIEW, ADMIN.id)).toThrow('disque plein')
    expectAtBase(harness)
  })
})

describe('createLifecycleService — export', () => {
  it('exporte les données du titulaire à l’heure de démo, sans sauvegarde ni diffusion', () => {
    const harness = start()
    expect(harness.service.exportData(ACTIVE.id, ACTIVE.id)).toEqual({
      ok: true,
      document: exportDocumentOf(ACTIVE, [], NOW + DAY_MS),
    })
    expectUntouched(harness)
  })
})

describe('createLifecycleService — tick', () => {
  it('ne sauvegarde ni ne diffuse quand rien n’est dû', () => {
    const harness = start()
    const before = harness.service.snapshot().state
    harness.service.tick()
    expect(harness.service.snapshot().state).toBe(before)
    expectUntouched(harness)
  })

  it('envoie le rappel une seule fois, puis ferme le compte à l’échéance', () => {
    const harness = start()
    realNow = CLOSE_AT - REMINDER_BEFORE_MS - DAY_MS
    harness.service.tick()
    harness.service.tick()
    const reminded = harness.service.snapshot().state
    expect(accountOf(reminded, SCHEDULED.id)?.closure?.reminderSentAt).toBe(CLOSE_AT - REMINDER_BEFORE_MS)
    expect(lastKind(reminded)).toBe('closure_reminder')
    expectCommitted(harness)

    realNow = CLOSE_AT - DAY_MS
    harness.service.tick()
    const closed = harness.service.snapshot().state
    expect(accountOf(closed, SCHEDULED.id)?.closedAt).toBe(CLOSE_AT)
    expect(lastKind(closed)).toBe('account_closed')
    expectCommitted(harness, 2)
  })

  it('journalise un échec de sauvegarde sans lever (minuteur), puis réessaie au tick suivant', () => {
    const harness = start()
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    failNextSave(harness, 'SQLITE_BUSY')
    realNow = CLOSE_AT - REMINDER_BEFORE_MS - DAY_MS
    expect(() => harness.service.tick()).not.toThrow()
    expect(logged).toHaveBeenCalledExactlyOnceWith(
      '[lifecycle] échec du traitement des échéances, nouvel essai au prochain tick',
      expect.objectContaining({ message: 'SQLITE_BUSY' }),
    )
    expectAtBase(harness)

    harness.service.tick()
    expect(lastKind(harness.service.snapshot().state)).toBe('closure_reminder')
    expect(harness.repository.load()).toEqual(harness.service.snapshot().state)
    expect(harness.broadcast).toHaveBeenCalledOnce()
  })
})
