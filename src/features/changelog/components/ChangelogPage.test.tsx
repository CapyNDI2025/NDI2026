import { render, screen, within } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import access from '../../account-lifecycle/components/AccessPage.module.css'
import type { RawMerge } from '../changelog.ts'
import { ChangelogPage } from './ChangelogPage.tsx'

const LIVE_SHA = '8c116730d05ce79a738a61ce32f532a305fe6f10'
const UNAVAILABLE = 'Journal indisponible pour cette version : il est généré lors du build de production.'

const MERGES: readonly RawMerge[] = [
  {
    sha: 'c7a123080eb074978515c296acacd92a2a355269',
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

/** Les entrées du journal, hors liens de la navigation principale. */
const entries = () => within(screen.getByRole('main')).getAllByRole('listitem')
const findEntries = () => within(screen.getByRole('main')).findAllByRole('listitem')

type Reply = () => Promise<Response>

const ok = (body: unknown): Reply => () => Promise.resolve(Response.json(body))
const offline: Reply = () => Promise.reject(new TypeError('Failed to fetch'))
const pending: Reply = () => new Promise(() => undefined)

/** Faux `fetch` : `/changelog.json` et `/api/health` (révision en ligne : le merge le plus récent par défaut). */
function fakeFetch(changelog: Reply, health: Reply = ok({ status: 'ok', revision: LIVE_SHA })) {
  return vi.fn<(url: string) => Promise<Response>>((url) => (url === '/changelog.json' ? changelog() : health()))
}

describe('ChangelogPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('announces the loading under the page title', () => {
    render(<ChangelogPage fetchFn={fakeFetch(pending, pending)} />)

    expect(screen.getByRole('heading', { level: 1, name: 'Journal des déploiements' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Chargement du journal…')
  })

  it('lists deployments by day, most recent first, and marks the one online', async () => {
    render(<ChangelogPage fetchFn={fakeFetch(ok(MERGES))} />)

    const days = await screen.findAllByRole('heading', { level: 2 })
    expect(days.map((day) => day.textContent)).toEqual(['4 décembre 2026', '3 décembre 2026'])
    const [live, hotfix] = entries()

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
    expect(hotfix).toHaveTextContent("22:14AutreMerge branch 'hotfix' into mainc7a1230")
    expect(within(hotfix!).queryByRole('link')).not.toBeInTheDocument()
  })

  it('themes the whole page with the light Namib Flow scope of /acces and tags each type badge', async () => {
    render(<ChangelogPage fetchFn={fakeFetch(ok(MERGES))} />)

    const scope = screen.getByRole('banner').closest('[data-theme]')
    expect(access.namibTheme).toBeTruthy()
    expect(scope).toHaveClass(String(access.namibTheme))
    expect(scope).toHaveAttribute('data-theme', 'namib')
    expect(scope).toContainElement(screen.getByRole('contentinfo'))
    expect(await screen.findByText('Nouveauté')).toHaveAttribute('data-type', 'feat')
  })

  it('marks the journal as the current page of the main navigation', () => {
    render(<ChangelogPage fetchFn={fakeFetch(ok(MERGES))} />)

    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument()
    expect(screen.getByRole('link', { current: 'page' })).toHaveAccessibleName('Journal')
  })

  it('shows the journal without an online badge when the health check fails', async () => {
    render(<ChangelogPage fetchFn={fakeFetch(ok(MERGES), offline)} />)

    expect(await findEntries()).toHaveLength(2)
    expect(screen.queryByText('En ligne')).not.toBeInTheDocument()
    expect(screen.getByRole('main').querySelector('[aria-current]')).toBeNull()
  })

  it.each([
    ['is missing', () => Promise.resolve(new Response('absent', { status: 404 }))],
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

    expect(await findEntries()).toHaveLength(2)
    expect(fetchFn).toHaveBeenCalledTimes(4)
  })

  it('fetches the same-origin journal and health check with the global fetch by default', async () => {
    const fetchFn = fakeFetch(ok([]))
    vi.stubGlobal('fetch', fetchFn)
    render(<ChangelogPage />)

    expect(await screen.findByText(UNAVAILABLE)).toBeInTheDocument()
    expect(fetchFn.mock.calls.map(([url]) => url).toSorted()).toEqual(['/api/health', '/changelog.json'])
  })
})
