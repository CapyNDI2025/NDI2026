// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest'
import { DAY_MS } from '../../src/features/account-lifecycle/config.ts'
import { exportDocumentOf, type ExportOutcome } from '../../src/features/account-lifecycle/export.ts'
import type { LifecycleEvent, OnboardingStepId } from '../../src/features/account-lifecycle/types.ts'
import { makeAccount, makeRequest, makeState, NOW } from '../../src/test/lifecycle-fixtures.ts'
import { createRouter } from '../http/router.ts'
import { createEventHub, type EventHub } from '../http/sse.ts'
import { startTestServer } from '../testing/http-server.ts'
import {
  registerLifecycleRoutes,
  requireParam,
  type LifecycleService,
  type ServiceError,
  type ServiceResult,
} from './routes.ts'

const STATE = makeState()
const OK: ServiceResult = { ok: true }
const DOCUMENT = exportDocumentOf(makeAccount({ login: 'lea.martin' }), [], NOW)

interface FakeService extends LifecycleService {
  readonly calls: unknown[][]
  result: ServiceResult
  exported: ExportOutcome
}

function createFake(): FakeService {
  const calls: unknown[][] = []
  const fake: FakeService = {
    calls,
    result: OK,
    exported: { ok: true, document: DOCUMENT },
    snapshot: () => ({ state: STATE, now: NOW }),
    submit: (request) => {
      calls.push(['submit', request])
      return 'account-9'
    },
    dispatch: (...args) => {
      calls.push(['dispatch', ...args])
      return fake.result
    },
    completeOnboarding: (...args) => {
      calls.push(['completeOnboarding', ...args])
      return fake.result
    },
    advanceClock: (...args) => {
      calls.push(['advanceClock', ...args])
      return fake.result
    },
    resetClock: (...args) => {
      calls.push(['resetClock', ...args])
      return fake.result
    },
    resetDemo: (...args) => {
      calls.push(['resetDemo', ...args])
      return fake.result
    },
    exportData: (...args) => {
      calls.push(['exportData', ...args])
      return fake.exported
    },
  }
  return fake
}

let hub: EventHub | null = null
let service = createFake()

async function start(): Promise<string> {
  service = createFake()
  const created = createEventHub()
  hub = created
  const router = createRouter()
  registerLifecycleRoutes(router, service, created)
  const { url } = await startTestServer((req, res) => {
    router.handle(req, res).then((handled) => {
      if (!handled) res.writeHead(404).end()
    }, () => res.writeHead(500).end())
  })
  return url
}

afterEach(async () => {
  hub?.close()
  hub = null
})

function demoHeaders(user: string | null): Record<string, string> {
  return user === null ? {} : { 'X-Demo-User': user }
}

function post(url: string, body: unknown, user: string | null = 'admin-1'): Promise<Response> {
  const headers = { 'Content-Type': 'application/json', ...demoHeaders(user) }
  return fetch(url, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) })
}

describe('GET /api/lifecycle/state', () => {
  it('returns the snapshot', async () => {
    const url = await start()

    const response = await fetch(`${url}/api/lifecycle/state`)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ state: STATE, now: NOW })
  })
})

describe('POST /api/lifecycle/requests', () => {
  const draft = { ...makeRequest(), missionStart: '2026-12-10', missionEnd: '2026-12-20' }

  it('creates the account and returns the snapshot with its id (no user needed)', async () => {
    const url = await start()

    const response = await post(`${url}/api/lifecycle/requests`, { request: draft }, null)

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ state: STATE, now: NOW, accountId: 'account-9' })
    expect(service.calls).toEqual([['submit', draft]])
  })

  it('returns the field errors of a request that breaks business rules', async () => {
    const url = await start()

    const response = await post(`${url}/api/lifecycle/requests`, { request: { ...draft, fullName: 'A' } })

    expect(response.status).toBe(400)
    const body = (await response.json()) as { error: string; fields: Record<string, string> }
    expect(body.error).toBe('invalid_request')
    expect(Object.keys(body.fields)).toEqual(['fullName'])
    expect(service.calls).toEqual([])
  })

  it.each([
    ['a missing request', {}],
    ['a request of the wrong shape', { request: { fullName: 12 } }],
    ['a body that is not an object', [1]],
    ['a null body', null],
  ])('rejects %s with 400 invalid_request', async (_label, body) => {
    const url = await start()

    const response = await post(`${url}/api/lifecycle/requests`, body)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'invalid_request' })
  })

  it('rejects malformed JSON and a missing content type', async () => {
    const url = await start()

    expect((await post(`${url}/api/lifecycle/requests`, '{nope')).status).toBe(400)
    const noType = await fetch(`${url}/api/lifecycle/requests`, { method: 'POST', body: '{}' })
    expect(noType.status).toBe(415)
  })
})

describe('POST /api/lifecycle/accounts/:id/events', () => {
  const event: LifecycleEvent = { type: 'approve' }

  it('dispatches the event for the demo user and returns the snapshot', async () => {
    const url = await start()

    const response = await post(`${url}/api/lifecycle/accounts/${encodeURIComponent('a b')}/events`, { event }, 'lead-1')

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ state: STATE, now: NOW })
    expect(service.calls).toEqual([['dispatch', 'a b', event, 'lead-1']])
  })

  it.each<[ServiceError, number]>([
    ['unknown_user', 401],
    ['forbidden', 403],
    ['not_found', 404],
    ['invalid_transition', 409],
    ['missing_reason', 400],
    ['closure_too_soon', 400],
  ])('maps the service error %s to HTTP %i', async (error, status) => {
    const url = await start()
    service.result = { ok: false, error }

    const response = await post(`${url}/api/lifecycle/accounts/account-1/events`, { event })

    expect(response.status).toBe(status)
    expect(await response.json()).toEqual({ error })
  })

  it('answers 401 unknown_user without calling the service when the header is missing or blank', async () => {
    const url = await start()

    for (const user of [null, '  ']) {
      const response = await post(`${url}/api/lifecycle/accounts/account-1/events`, { event }, user)
      expect(response.status).toBe(401)
      expect(await response.json()).toEqual({ error: 'unknown_user' })
    }
    expect(service.calls).toEqual([])
  })

  it.each([
    ['an unknown event type', { event: { type: 'explode' } }],
    ['a missing payload field', { event: { type: 'pause' } }],
    ['no event', {}],
  ])('rejects %s with 400 invalid_request', async (_label, body) => {
    const url = await start()

    const response = await post(`${url}/api/lifecycle/accounts/account-1/events`, body)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'invalid_request' })
    expect(service.calls).toEqual([])
  })

  it('answers 400 on a badly encoded account id', async () => {
    const url = await start()

    const response = await post(`${url}/api/lifecycle/accounts/%E0%A4%A/events`, { event })

    expect(response.status).toBe(400)
  })
})

describe('POST /api/lifecycle/accounts/:id/onboarding', () => {
  const stepId: OnboardingStepId = 'profile'

  it('completes the step and returns the snapshot', async () => {
    const url = await start()

    const response = await post(`${url}/api/lifecycle/accounts/account-1/onboarding`, { stepId }, 'account-1')

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ state: STATE, now: NOW })
    expect(service.calls).toEqual([['completeOnboarding', 'account-1', stepId, 'account-1']])
  })

  it.each<[ServiceError, number]>([
    ['unknown_user', 401],
    ['forbidden', 403],
    ['not_found', 404],
    ['invalid_transition', 409],
  ])('maps the service error %s to HTTP %i', async (error, status) => {
    const url = await start()
    service.result = { ok: false, error }

    const response = await post(`${url}/api/lifecycle/accounts/account-1/onboarding`, { stepId })

    expect(response.status).toBe(status)
    expect(await response.json()).toEqual({ error })
  })

  it('requires the header and a known step', async () => {
    const url = await start()
    const target = `${url}/api/lifecycle/accounts/account-1/onboarding`

    expect((await post(target, { stepId }, null)).status).toBe(401)
    for (const body of [{ stepId: 'nope' }, {}, { stepId: 3 }]) {
      const response = await post(target, body)
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ error: 'invalid_request' })
    }
    expect(service.calls).toEqual([])
  })
})

const target = (url: string): string => `${url}/api/lifecycle/clock`

describe('POST /api/lifecycle/clock', () => {
  it('advances the clock', async () => {
    const url = await start()

    const response = await post(target(url), { advanceMs: DAY_MS })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ state: STATE, now: NOW })
    expect(service.calls).toEqual([['advanceClock', 'admin-1', DAY_MS]])
  })

  it('accepts the 30 days upper bound', async () => {
    const url = await start()

    expect((await post(target(url), { advanceMs: 30 * DAY_MS })).status).toBe(200)
  })

  it('resets the clock', async () => {
    const url = await start()

    const response = await post(target(url), { reset: true })

    expect(response.status).toBe(200)
    expect(service.calls).toEqual([['resetClock', 'admin-1']])
  })

  it.each<[ServiceError, number]>([
    ['unknown_user', 401],
    ['forbidden', 403],
  ])('maps the service error %s to HTTP %i', async (error, status) => {
    const url = await start()
    service.result = { ok: false, error }

    expect((await post(target(url), { advanceMs: 1000 })).status).toBe(status)
    expect((await post(target(url), { reset: true })).status).toBe(status)
  })

  it('answers 401 when the header is missing', async () => {
    const url = await start()

    expect((await post(target(url), { reset: true }, null)).status).toBe(401)
    expect(service.calls).toEqual([])
  })

  it.each([
    ['zero', { advanceMs: 0 }],
    ['negative', { advanceMs: -5 }],
    ['over 30 days', { advanceMs: 30 * DAY_MS + 1 }],
    ['a string', { advanceMs: '1000' }],
    ['null', { advanceMs: null }],
    ['reset false', { reset: false }],
    ['reset and advance together', { reset: true, advanceMs: 1000 }],
    ['an empty object', {}],
  ])('rejects advanceMs %s with 400 invalid_request', async (_label, body) => {
    const url = await start()

    const response = await post(target(url), body)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error: 'invalid_request' })
    expect(service.calls).toEqual([])
  })
})

const reset = (url: string, user?: string | null): Promise<Response> => post(`${url}/api/lifecycle/reset`, {}, user)

describe('POST /api/lifecycle/reset', () => {
  it('resets the demo for the admin and returns the fresh snapshot', async () => {
    const url = await start()

    const response = await reset(url)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ state: STATE, now: NOW })
    expect(service.calls).toEqual([['resetDemo', 'admin-1']])
  })

  it('answers 403 forbidden to a member, and 401 without calling the service when the header is missing', async () => {
    const url = await start()
    service.result = { ok: false, error: 'forbidden' }

    const refused = await reset(url, 'account-1')

    expect(refused.status).toBe(403)
    expect(await refused.json()).toEqual({ error: 'forbidden' })
    expect((await reset(url, null)).status).toBe(401)
    expect(service.calls).toEqual([['resetDemo', 'account-1']])
  })
})

const download = (url: string, user: string | null = 'account-1'): Promise<Response> =>
  fetch(`${url}/api/lifecycle/accounts/account-1/export`, { headers: demoHeaders(user) })

describe('GET /api/lifecycle/accounts/:id/export', () => {
  it('sends the holder their data as an indented JSON attachment named after their login, never cached', async () => {
    const url = await start()

    const response = await download(url)

    expect(response.status).toBe(200)
    expect(response.headers.get('content-disposition')).toBe('attachment; filename="mes-donnees-lea.martin.json"')
    expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.text()).toBe(`${JSON.stringify(DOCUMENT, null, 2)}\n`)
    expect(service.calls).toEqual([['exportData', 'account-1', 'account-1']])
  })

  it.each<[(ExportOutcome & { ok: false })['error'], number]>([
    ['unknown_user', 401],
    ['forbidden', 403],
    ['not_found', 404],
  ])('maps the refusal %s to HTTP %i without any attachment', async (error, status) => {
    const url = await start()
    service.exported = { ok: false, error }

    const response = await download(url, 'staff-admin')

    expect(response.status).toBe(status)
    expect(response.headers.get('content-disposition')).toBeNull()
    expect(await response.json()).toEqual({ error })
  })

  it('answers 401 unknown_user without calling the service when the header is missing', async () => {
    const url = await start()

    const response = await download(url, null)

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({ error: 'unknown_user' })
    expect(service.calls).toEqual([])
  })
})

describe('GET /api/lifecycle/stream', () => {
  it('hands the connection to the hub without any initial snapshot', async () => {
    const url = await start()

    const response = await fetch(`${url}/api/lifecycle/stream`)
    const reader = (response.body as ReadableStream<Uint8Array>).getReader()
    const first = await reader.read()

    expect(response.headers.get('content-type')).toContain('text/event-stream')
    expect(new TextDecoder().decode(first.value)).not.toContain('event: snapshot')
    expect(hub?.size()).toBe(1)
    await reader.cancel()
  })
})

describe('routing', () => {
  it('answers 405 for a wrong method on a known path', async () => {
    const url = await start()

    const response = await fetch(`${url}/api/lifecycle/state`, { method: 'POST' })

    expect(response.status).toBe(405)
  })
})

describe('requireParam', () => {
  it('returns a present parameter and rejects a missing one with 400', () => {
    expect(requireParam({ id: 'a' }, 'id')).toBe('a')
    expect(() => requireParam({}, 'id')).toThrow(expect.objectContaining({ status: 400 }))
  })
})
