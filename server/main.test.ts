// @vitest-environment node
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { DAY_MS } from '../src/features/account-lifecycle/config.ts'
import { epochToIsoDate } from '../src/features/account-lifecycle/format.ts'
import type { LifecycleState } from '../src/features/account-lifecycle/types.ts'
import { makeRequest } from '../src/test/lifecycle-fixtures.ts'
import { openDatabase } from './db/database.ts'
import { createRunRepository } from './game/repository.ts'
import { start } from './main.ts'
import { runFor } from './testing/game.ts'

const INDEX_HTML = '<!doctype html><title>NDI 2026</title>'

interface Snapshot {
  readonly state: LifecycleState
  readonly accountId?: string
}

/**
 * Environnement de test : port éphémère, base en mémoire, `dist` temporaire contenant `index.html`
 * et `loop.js`, lien symbolique circulaire dont la lecture échoue de façon inattendue (ELOOP).
 */
function testEnv(): Record<string, string> {
  const distDir = mkdtempSync(join(tmpdir(), 'ndi-main-'))
  writeFileSync(join(distDir, 'index.html'), INDEX_HTML)
  symlinkSync('loop.js', join(distDir, 'loop.js'))
  onTestFinished(() => rmSync(distDir, { recursive: true, force: true }))
  return { PORT: '0', HOST: '127.0.0.1', DATABASE_PATH: ':memory:', DIST_DIR: distDir, TICK_INTERVAL_MS: '1000' }
}

/** Serveur complet, arrêté automatiquement à la fin du test. */
async function boot(extraEnv: Record<string, string> = {}): Promise<string> {
  const server = await start({ ...testEnv(), ...extraEnv })
  onTestFinished(() => server.close())
  return server.url
}

function post(url: string, body: unknown, headers: Record<string, string> = {}): Promise<Response> {
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })
}

function clockAs(url: string, client: string): Promise<Response> {
  return post(`${url}/api/lifecycle/clock`, { reset: true }, { 'X-Forwarded-For': `192.0.2.1, ${client}` })
}

async function snapshotOf(response: Response): Promise<Snapshot> {
  return (await response.json()) as Snapshot
}

const CURL_AGENT = { 'User-Agent': 'curl/8.5.0' }
/** Formulaire envoyé par curl (`-d action=…`). */
const CURL = { ...CURL_AGENT, 'Content-Type': 'application/x-www-form-urlencoded' }
const ADMIN = { 'X-Demo-User': 'staff-admin' }

/** Base fichier qui contient déjà ces parties ; `runIds` lit ensuite ce qu'elle garde. */
function runsFile(accountIds: readonly string[]): { readonly env: Record<string, string>; readonly databasePath: string; readonly runIds: () => string[] } {
  const folder = mkdtempSync(join(tmpdir(), 'ndi-runs-'))
  const databasePath = join(folder, 'ndi.sqlite')
  const env = { ...testEnv(), DATABASE_PATH: databasePath }
  onTestFinished(() => rmSync(folder, { recursive: true, force: true }))
  const seed = openDatabase(databasePath)
  accountIds.forEach((id, index) => createRunRepository(seed).save(runFor(id), index + 1))
  seed.close()
  const runIds = (): string[] => {
    const db = openDatabase(databasePath)
    try {
      return createRunRepository(db).all().map((run) => run.accountId)
    } finally {
      db.close()
    }
  }
  return { env, databasePath, runIds }
}

/** Callback du tick enregistré par `start`, à déclencher à la main. */
function captureTick(): () => void {
  const setTimer = vi.spyOn(globalThis, 'setInterval')
  return () => {
    const tick = setTimer.mock.calls.at(-1)?.[0]
    if (typeof tick !== 'function') throw new Error('tick non enregistré')
    tick()
  }
}

/** Boot sur base fichier, partie de l'aventurier n°1 créée par curl, puis fermeture du compte n°1 à échéance. */
async function withClosingPlayer() {
  const tick = captureTick()
  const { env, databasePath, runIds } = runsFile([])
  const server = await start(env)
  onTestFinished(() => server.close())
  const played = await fetch(`${server.url}/aventurier/1/journee`, { method: 'POST', headers: CURL, body: 'action=valider' })
  expect(played.status).toBeLessThan(500)
  expect(runIds()).toEqual(['demo-member'])
  const scheduled = await post(
    `${server.url}/api/lifecycle/accounts/demo-member/events`,
    { event: { type: 'schedule_closure', closeAt: Date.now() + 4 * DAY_MS, retention: 'standard' } },
    ADMIN,
  )
  expect(scheduled.status).toBe(200)
  // Une fermeture programmée joue encore ; l'échéance passée, le tick ferme le compte puis nettoie.
  const advanced = await post(`${server.url}/api/lifecycle/clock`, { advanceMs: 5 * DAY_MS }, ADMIN)
  expect(advanced.status).toBe(200)
  return { databasePath, runIds, tick }
}

describe('start', () => {
  it('reports the revision given by APP_REVISION on /api/health', async () => {
    const url = await boot({ APP_REVISION: 'sha1234' })

    await expect((await fetch(`${url}/api/health`)).json()).resolves.toEqual({ status: 'ok', revision: 'sha1234' })
  })

  it('serves health probes and the built front end', async () => {
    const url = await boot()

    await expect((await fetch(`${url}/healthz`)).text()).resolves.toBe('ok')
    await expect((await fetch(`${url}/api/health`)).json()).resolves.toEqual({ status: 'ok', revision: 'dev' })
    const page = await fetch(`${url}/`)
    expect(page.headers.get('content-type')).toBe('text/html; charset=utf-8')
    await expect(page.text()).resolves.toBe(INDEX_HTML)
  })

  it('shares one lifecycle state between the API and the terminal', async () => {
    const url = await boot()
    // La validation refuse une mission commençant dans le passé : dates relatives à l'heure réelle.
    const request = makeRequest({
      missionStart: epochToIsoDate(Date.now() + DAY_MS),
      missionEnd: epochToIsoDate(Date.now() + 30 * DAY_MS),
    })

    const seeded = await snapshotOf(await fetch(`${url}/api/lifecycle/state`))
    expect(seeded.state.accounts.map((account) => account.id)).toEqual(['demo-member', 'demo-pending', 'demo-paused'])

    const created = await post(`${url}/api/lifecycle/requests`, { request })
    expect(created.status).toBe(201)
    const { accountId } = await snapshotOf(created)

    const reviewed = await post(`${url}/api/lifecycle/accounts/${String(accountId)}/events`, { event: { type: 'start_review' } }, ADMIN)
    expect(reviewed.status).toBe(200)
    const { state } = await snapshotOf(reviewed)
    expect(state.accounts.find((account) => account.id === accountId)?.status).toBe('in_review')

    const terminal = await fetch(url, { headers: CURL_AGENT })
    expect(terminal.headers.get('content-type')).toBe('text/plain; charset=utf-8')
    await expect(terminal.text()).resolves.toContain('4 dossiers')

    const decided = await fetch(`${url}/aventurier/3`, { method: 'POST', headers: CURL, body: 'action=examiner' })
    expect(decided.status).toBe(200)
    const shared = await snapshotOf(await fetch(`${url}/api/lifecycle/state`))
    expect(shared.state.accounts.find((account) => account.id === 'demo-pending')?.status).toBe('in_review')
  })

  it('shows the characters created with curl -d to the site through /api/game/board', async () => {
    const url = await boot()
    await expect((await fetch(`${url}/api/game/board`)).json()).resolves.toEqual({ adventurers: [] })

    const created = await fetch(`${url}/nouveau`, { method: 'POST', headers: CURL, body: 'nom=Grace Hopper&role=logistique&jours=5' })
    expect(created.status).toBe(201)

    const board = (await (await fetch(`${url}/api/game/board`)).json()) as { readonly adventurers: readonly unknown[] }
    expect(board.adventurers).toEqual([expect.objectContaining({ number: 4, name: 'Grace Hopper', day: 1, totalDays: 5, phase: 'cards' })])
  })

  it('rate-limits mutations per client: a burst of 30, then 429', async () => {
    const url = await boot()
    const statuses: number[] = []

    for (let attempt = 0; attempt < 40; attempt += 1) {
      statuses.push((await post(`${url}/api/lifecycle/clock`, { reset: true })).status)
    }

    expect(statuses.slice(0, 30)).toEqual(Array.from({ length: 30 }, () => 401))
    expect(statuses.at(-1)).toBe(429)
  })

  it('with TRUST_PROXY, gives each forwarded client its own bucket; without it they share one', async () => {
    const trusted = await boot({ TRUST_PROXY: '1' })
    const shared = await boot()

    for (let attempt = 0; attempt < 30; attempt += 1) await clockAs(trusted, '198.51.100.1')
    expect((await clockAs(trusted, '198.51.100.1')).status).toBe(429)
    expect((await clockAs(trusted, '198.51.100.2')).status).toBe(401)

    for (let attempt = 0; attempt < 30; attempt += 1) await clockAs(shared, '198.51.100.1')
    expect((await clockAs(shared, '198.51.100.2')).status).toBe(429)
  })

  it('answers 500 and logs the request when the app fails unexpectedly', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const url = await boot()

    const response = await fetch(`${url}/loop.js`)

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({ error: 'Erreur interne du serveur' })
    expect(logged).toHaveBeenCalledWith(
      '[server] erreur inattendue sur "GET /loop.js"',
      expect.objectContaining({ code: 'ELOOP' }),
    )
  })

  it('rejects an invalid configuration before opening anything', async () => {
    await expect(start({ ...testEnv(), PORT: 'abc' })).rejects.toThrow(/PORT must be an integer/)
  })

  it('close() stops the tick, ends live streams, then closes the server and the database', async () => {
    const setTimer = vi.spyOn(globalThis, 'setInterval')
    const clearTimer = vi.spyOn(globalThis, 'clearInterval')
    const closeDatabase = vi.spyOn(DatabaseSync.prototype, 'close')
    const server = await start(testEnv())
    const timer = setTimer.mock.results[0]?.value
    const stream = await fetch(`${server.url}/api/lifecycle/stream`)
    const reader = stream.body!.getReader()
    await reader.read()

    await server.close()

    expect(setTimer).toHaveBeenCalledWith(expect.any(Function), 1000)
    expect(timer?.hasRef()).toBe(false)
    expect(clearTimer).toHaveBeenCalledWith(timer)
    await expect(reader.read()).resolves.toMatchObject({ done: true })
    expect(closeDatabase).toHaveBeenCalledOnce()
    await expect(fetch(`${server.url}/healthz`)).rejects.toThrow('fetch failed')
  })

  describe('parties des aventuriers', () => {
    it('nettoie au démarrage les parties des comptes absents ou inactifs', async () => {
      const { env, runIds } = runsFile(['demo-member', 'demo-pending', 'ghost'])
      const server = await start(env)
      await server.close()

      expect(runIds()).toEqual(['demo-member'])
    })

    it('nettoie à chaque tick les parties des comptes qui ne jouent plus', async () => {
      const { runIds, tick } = await withClosingPlayer()

      tick()

      expect(runIds()).toEqual([])
    })

    it('journalise un échec de nettoyage sans arrêter le tick', async () => {
      const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const { databasePath, tick } = await withClosingPlayer()
      const other = openDatabase(databasePath)
      other.exec('DROP TABLE expedition_runs')
      other.close()

      expect(tick).not.toThrow()

      expect(logged).toHaveBeenCalledWith(expect.stringContaining('[game] échec du nettoyage'), expect.anything())
    })
  })
})
