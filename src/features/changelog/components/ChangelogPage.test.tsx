import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ADMIN } from '../../../test/lifecycle-fixtures.ts'
import cockpit from '../../cockpit/CockpitHome.module.css'
import type { RawMerge } from '../changelog.ts'
import type { RawCommit } from '../commits.ts'
import { ChangelogPage } from './ChangelogPage.tsx'

/** Seule l'administration du QG ouvre le journal (garde de `/log`) : l'onglet est connecté avec son compte, sans client ni flux. */
vi.mock('../../account-lifecycle/identity/useCurrentAccount.ts', () => ({ useCurrentAccount: () => ({ account: ADMIN, loading: false }) }))

const LIVE_SHA = '8c116730d05ce79a738a61ce32f532a305fe6f10'
const HOTFIX_SHA = 'c7a123080eb074978515c296acacd92a2a355269'
const UNAVAILABLE = 'Journal indisponible pour cette version : il est généré lors du build de production.'

const MERGES: readonly RawMerge[] = [
  {
    sha: HOTFIX_SHA,
    date: '2026-12-03T22:14:50+01:00',
    subject: "Merge branch 'hotfix' into main",
    body: '',
  },
  {
    sha: LIVE_SHA,
    date: '2026-12-04T00:15:03+01:00',
    subject: 'Merge pull request #42 from CapyNDI2025/feat/closure',
    body: 'feat(lifecycle)!: close accounts on schedule',
  },
]

/** PR 42 : b1 puis b2 sur sa branche ; le hotfix a apporté c1. */
const COMMITS: readonly RawCommit[] = [
  { sha: LIVE_SHA, parents: [HOTFIX_SHA, 'b2b2b2b'], date: '2026-12-03T23:15:03Z', subject: 'Merge pull request #42' },
  { sha: 'b2b2b2b', parents: ['b1b1b1b'], date: '2026-12-03T23:05:00Z', subject: 'feat(lifecycle): schedule the closure' },
  { sha: 'b1b1b1b', parents: ['a0a0a0a'], date: '2026-12-03T22:50:00Z', subject: 'test(lifecycle): cover the closure date' },
  { sha: HOTFIX_SHA, parents: ['a0a0a0a', 'c1c1c1c'], date: '2026-12-03T21:14:50Z', subject: "Merge branch 'hotfix'" },
  { sha: 'c1c1c1c', parents: ['a0a0a0a'], date: '2026-12-03T21:00:00Z', subject: 'fix(server): restart cleanly' },
  { sha: 'a0a0a0a', parents: [], date: '2026-12-03T20:00:00Z', subject: 'chore: start' },
]

const PULLS = [{ number: 42, title: 'feat(lifecycle)!: close accounts', body: '## Description\n\nFerme les comptes **à la date prévue**.' }]

type Reply = () => Promise<Response>

const ok = (body: unknown): Reply => () => Promise.resolve(Response.json(body))
const notFound: Reply = () => Promise.resolve(new Response('absent', { status: 404 }))
const offline: Reply = () => Promise.reject(new TypeError('Failed to fetch'))
const pending: Reply = () => new Promise(() => undefined)

const SOURCES: Readonly<Record<string, Reply>> = {
  '/api/health': ok({ status: 'ok', revision: LIVE_SHA }),
  '/commits.json': ok(COMMITS),
  '/pulls.json': ok(PULLS),
}

/** Faux `fetch` : `changelog` pour `/changelog.json`, les autres fichiers complets sauf `overrides`. */
function fakeFetch(changelog: Reply, overrides: Readonly<Record<string, Reply>> = {}) {
  const routes: Readonly<Record<string, Reply>> = { ...SOURCES, ...overrides, '/changelog.json': changelog }
  return vi.fn<(url: string) => Promise<Response>>((url) => (routes[url] ?? notFound)())
}

/** Cartes de déploiement, une fois le journal affiché (ni la navigation, ni les commits des `<details>`). */
async function findDeploys(): Promise<HTMLElement[]> {
  await screen.findAllByRole('heading', { level: 2 })
  const dayLists = within(screen.getByRole('main')).getAllByRole('list').filter((list) => list.closest('details') === null)
  return dayLists.flatMap((list) => Array.from(list.children, (card) => card as HTMLElement))
}

const announcement = () => screen.getByText(/affichés?$/)

describe('ChangelogPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    globalThis.history.replaceState(null, '', '/')
    globalThis.localStorage.clear()
  })

  it('announces the loading under the page title', () => {
    render(<ChangelogPage fetchFn={fakeFetch(pending, { '/api/health': pending })} />)

    expect(screen.getByText('Défi Toyota · développez façon TPS')).toHaveClass(String(cockpit.heading))
    expect(screen.getByRole('heading', { level: 1, name: 'Journal des déploiements' })).toHaveClass(String(cockpit.title))
    expect(screen.getByRole('status')).toHaveTextContent('Chargement du journal…')
  })

  it('lists deployments by day, most recent first, and marks the one online', async () => {
    render(<ChangelogPage fetchFn={fakeFetch(ok(MERGES))} />)

    const [live, hotfix] = await findDeploys()
    const days = screen.getAllByRole('heading', { level: 2 })
    expect(days.map((day) => day.textContent)).toEqual(['4 décembre 2026', '3 décembre 2026'])

    expect(live).toHaveAttribute('aria-current', 'true')
    expect(live).toHaveTextContent('00:15Nouveautélifecycle')
    expect(within(live!).getByText('close accounts on schedule')).toBeInTheDocument()
    expect(within(live!).getByText('Rupture')).toBeInTheDocument()
    expect(within(live!).getByText('En ligne')).toBeInTheDocument()
    expect(within(live!).getByText('8c11673')).toBeInTheDocument()
    const link = within(live!).getByRole('link', { name: 'PR #42 (nouvel onglet)' })
    expect(link).toHaveAttribute('href', 'https://github.com/CapyNDI2025/NDI2026/pull/42')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')

    expect(hotfix).not.toHaveAttribute('aria-current')
    expect(hotfix).toHaveTextContent("22:14AutreMerge branch 'hotfix' into main1 commit")
    expect(within(hotfix!).queryByRole('link')).not.toBeInTheDocument()
  })

  it('describes each deployment and folds the commits it brought, with their time', async () => {
    const user = userEvent.setup()
    render(<ChangelogPage fetchFn={fakeFetch(ok(MERGES))} />)
    const [live, hotfix] = await findDeploys()

    expect(within(live!).getByText('Ferme les comptes à la date prévue.')).toBeInTheDocument()
    const summary = within(live!).getByText('2 commits')
    await user.click(summary)
    expect(summary.closest('details')).toHaveAttribute('open')
    expect(within(summary.closest('details')!).getAllByRole('listitem').map((commit) => commit.textContent)).toEqual([
      '3 déc. 2026, 23:50test(lifecycle): cover the closure dateb1b1b1b',
      '00:05feat(lifecycle): schedule the closureb2b2b2b',
    ])
    expect(within(hotfix!).getByText('1 commit').closest('details')).toHaveTextContent('22:00fix(server): restart cleanlyc1c1c1c')
  })

  it.each([
    ['missing', notFound],
    ['unreachable', offline],
  ])('keeps the titles alone when the commits and pull requests are %s', async (_label, reply) => {
    render(<ChangelogPage fetchFn={fakeFetch(ok(MERGES), { '/commits.json': reply, '/pulls.json': reply })} />)

    expect(await findDeploys()).toHaveLength(2)
    expect(screen.getByText('close accounts on schedule')).toBeInTheDocument()
    expect(document.querySelector('details')).toBeNull()
    expect(screen.queryByText('Ferme les comptes à la date prévue.')).not.toBeInTheDocument()
  })

  it('themes the whole page like the cockpit home and tags each type badge', async () => {
    render(<ChangelogPage fetchFn={fakeFetch(ok(MERGES))} />)

    const scope = screen.getByRole('banner').closest('[data-theme]')
    expect(cockpit.theme).toBeTruthy()
    expect(scope).toHaveClass(String(cockpit.theme))
    expect(scope).toHaveAttribute('data-theme', 'cockpit')
    expect(scope).toContainElement(screen.getByRole('contentinfo'))
    expect(await screen.findByText('Nouveauté')).toHaveAttribute('data-type', 'feat')
  })

  it('offers the fatigue mode in the header, like the other screens', async () => {
    const user = userEvent.setup()
    render(<ChangelogPage fetchFn={fakeFetch(ok(MERGES))} />)
    const toggle = screen.getByRole('button', { name: 'Mode fatigue' })

    await user.click(toggle)

    expect(toggle).toHaveAttribute('aria-pressed', 'true')
  })

  it('marks the journal as the current page of the main navigation', () => {
    render(<ChangelogPage fetchFn={fakeFetch(ok(MERGES))} />)

    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument()
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Journal')
  })

  it('shows the journal without an online badge when the health check fails', async () => {
    render(<ChangelogPage fetchFn={fakeFetch(ok(MERGES), { '/api/health': offline })} />)

    expect(await findDeploys()).toHaveLength(2)
    expect(screen.queryByText('En ligne')).not.toBeInTheDocument()
    expect(screen.getByRole('main').querySelector('[aria-current]')).toBeNull()
  })

  it.each([
    ['is missing', notFound],
    ['is not JSON', () => Promise.resolve(new Response('<!doctype html>', { status: 200 }))],
    ['is empty', ok([])],
  ])('explains that the journal is unavailable when the file %s', async (_label, changelog) => {
    render(<ChangelogPage fetchFn={fakeFetch(changelog)} />)

    expect(await screen.findByText(UNAVAILABLE)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('raises an alert when the journal cannot be reached', async () => {
    render(<ChangelogPage fetchFn={fakeFetch(offline)} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Journal des déploiements injoignable')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('ignores the answers of an effect cleaned up by StrictMode', async () => {
    const fetchFn = fakeFetch(ok(MERGES))
    render(
      <StrictMode>
        <ChangelogPage fetchFn={fetchFn} />
      </StrictMode>,
    )

    expect(await findDeploys()).toHaveLength(2)
    expect(fetchFn).toHaveBeenCalledTimes(8)
  })

  it('fetches the same-origin journal, health check, commits and pull requests with the global fetch by default', async () => {
    const fetchFn = fakeFetch(ok([]))
    vi.stubGlobal('fetch', fetchFn)
    render(<ChangelogPage />)

    expect(await screen.findByText(UNAVAILABLE)).toBeInTheDocument()
    expect(fetchFn.mock.calls.map(([url]) => url).toSorted()).toEqual([
      '/api/health',
      '/changelog.json',
      '/commits.json',
      '/pulls.json',
    ])
  })

  it('filters by type with toggle buttons, keeps the day grouping and lets "Tout" reset', async () => {
    const user = userEvent.setup()
    render(<ChangelogPage fetchFn={fakeFetch(ok(MERGES))} />)
    await findDeploys()
    const group = screen.getByRole('group', { name: 'Filtrer par type' })
    const button = (name: string) => within(group).getByRole('button', { name })
    expect(within(group).getAllByRole('button').map((item) => item.textContent)).toEqual(['Tout', 'Nouveauté (1)', 'Autre (1)'])
    expect(button('Tout')).toHaveAttribute('aria-pressed', 'true')
    expect(announcement()).toHaveTextContent('2 déploiements affichés')

    await user.click(button('Nouveauté (1)'))
    expect(announcement()).toHaveTextContent('1 déploiement affiché')
    expect(await findDeploys()).toHaveLength(1)
    expect(screen.getAllByRole('heading', { level: 2 }).map((day) => day.textContent)).toEqual(['4 décembre 2026'])
    expect(button('Nouveauté (1)')).toHaveAttribute('aria-pressed', 'true')
    expect(button('Tout')).toHaveAttribute('aria-pressed', 'false')

    await user.click(button('Autre (1)'))
    expect(await findDeploys()).toHaveLength(2)
    await user.click(button('Nouveauté (1)'))
    expect(await findDeploys()).toHaveLength(1)
    expect(screen.getAllByRole('heading', { level: 2 }).map((day) => day.textContent)).toEqual(['3 décembre 2026'])

    await user.click(button('Tout'))
    expect(await findDeploys()).toHaveLength(2)
    expect(button('Tout')).toHaveAttribute('aria-pressed', 'true')
  })

  it('announces the number of deployments shown in a polite live region', async () => {
    render(<ChangelogPage fetchFn={fakeFetch(ok(MERGES))} />)
    await findDeploys()

    expect(screen.getByText('2 déploiements affichés')).toHaveAttribute('aria-live', 'polite')
  })

  it('keeps the chosen types in the URL without adding history entries', async () => {
    const user = userEvent.setup()
    globalThis.history.replaceState(null, '', '/log?a=1#top')
    const length = globalThis.history.length
    render(<ChangelogPage fetchFn={fakeFetch(ok(MERGES))} />)
    await findDeploys()

    await user.click(screen.getByRole('button', { name: 'Nouveauté (1)' }))
    await user.click(screen.getByRole('button', { name: 'Autre (1)' }))
    expect(globalThis.location.href).toBe('http://localhost:3000/log?a=1&type=feat,other#top')
    await user.click(screen.getByRole('button', { name: 'Tout' }))
    expect(globalThis.location.href).toBe('http://localhost:3000/log?a=1#top')
    expect(globalThis.history.length).toBe(length)
  })

  it('opens with the types of a shared link already selected', async () => {
    globalThis.history.replaceState(null, '', '/log?type=other,nope')
    render(<ChangelogPage fetchFn={fakeFetch(ok(MERGES))} />)

    expect(await findDeploys()).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Autre (1)' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Tout' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('1 déploiement affiché')).toBeInTheDocument()
  })

  it('offers no filter when the journal is unavailable', async () => {
    render(<ChangelogPage fetchFn={fakeFetch(ok([]))} />)

    expect(await screen.findByText(UNAVAILABLE)).toBeInTheDocument()
    expect(screen.queryByRole('group')).not.toBeInTheDocument()
  })
})
