import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ADA } from '../../test/curl-board.ts'
import { CurlLiaisonPanel } from './CurlLiaisonPanel.tsx'

const SITE = 'https://namib.example.org'

type Reply = () => Promise<Response>

const board = (adventurers: readonly unknown[]): Reply => () => Promise.resolve(Response.json({ adventurers }))
const notFound: Reply = () => Promise.resolve(new Response('absent', { status: 404 }))
const offline: Reply = () => Promise.reject(new TypeError('Failed to fetch'))
const pending: Reply = () => new Promise(() => undefined)

/** Faux `fetch` qui rejoue les réponses dans l'ordre, puis répète la dernière. */
function replies(...queue: readonly Reply[]) {
  let call = 0
  return vi.fn<typeof fetch>(() => {
    const next = queue[Math.min(call, queue.length - 1)]!
    call += 1
    return next()
  })
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('CurlLiaisonPanel', () => {
  it('shows the curl link and the adventurers played in the terminal, with their live incident', async () => {
    const fetchFn = replies(board([ADA, { ...ADA, number: 5, name: 'Grace Hopper', incident: null, phase: 'cards' }]))
    render(<CurlLiaisonPanel site={SITE} fetchFn={fetchFn} />)

    expect(screen.getByRole('region', { name: 'Le cockpit en terminal' })).toBeInTheDocument()
    expect(screen.getByText('Connexion à la liaison satellite…')).toBeInTheDocument()
    expect(screen.getByText(`curl -sL ${SITE}`)).toBeInTheDocument()
    expect(screen.getByText(`curl -sL -d "nom=Ada&role=science&jours=7" ${SITE}/nouveau`)).toBeInTheDocument()

    const items = await screen.findAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual([
      'n°4Ada LovelaceJour 2/7 · En sortie dans les dunes35 pts · Pisteur des dunesImprévu : tempête de sable · erreurs 1/2',
      'n°5Grace HopperJour 2/7 · Au camp, préparatifs du matin35 pts · Pisteur des dunes',
    ])
    expect(fetchFn).toHaveBeenCalledWith('/api/game/board', expect.objectContaining({ signal: expect.any(AbortSignal) }))
  })

  it('invites the first curl -d while nobody plays', async () => {
    render(<CurlLiaisonPanel site={SITE} fetchFn={replies(board([]))} />)

    expect(await screen.findByText(/Aucun aventurier en liaison pour l’instant/)).toBeInTheDocument()
  })

  it('gives up quietly on a site that does not serve the board', async () => {
    vi.useFakeTimers()
    const fetchFn = replies(notFound)
    render(<CurlLiaisonPanel site={SITE} fetchFn={fetchFn} refreshMs={1000} />)
    await act(() => vi.advanceTimersByTimeAsync(5000))

    expect(screen.getByText('Liaison terminal indisponible sur cette version du site.')).toBeInTheDocument()
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })

  it('says when the link drops, retries, and shows the newcomers as they arrive', async () => {
    vi.useFakeTimers()
    const fetchFn = replies(offline, board([]), board([ADA]))
    render(<CurlLiaisonPanel site={SITE} fetchFn={fetchFn} refreshMs={1000} />)

    await act(() => vi.advanceTimersByTimeAsync(0))
    expect(screen.getByText('Liaison satellite coupée : nouvel essai dans un instant.')).toBeInTheDocument()
    await act(() => vi.advanceTimersByTimeAsync(1000))
    expect(screen.getByText(/Aucun aventurier en liaison/)).toBeInTheDocument()
    await act(() => vi.advanceTimersByTimeAsync(1000))
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
  })

  it('stops listening when it leaves the page, even mid-request', async () => {
    vi.useFakeTimers()
    const aborted = vi.fn<typeof fetch>((_input, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
    }))
    const { unmount } = render(<CurlLiaisonPanel site={SITE} fetchFn={aborted} refreshMs={1000} />)
    unmount()
    await act(() => vi.advanceTimersByTimeAsync(5000))

    expect(aborted).toHaveBeenCalledTimes(1)
  })

  it('uses the page address and the browser fetch by default', async () => {
    const fetchFn = vi.fn<typeof fetch>(pending)
    vi.stubGlobal('fetch', fetchFn)
    render(<CurlLiaisonPanel />)

    expect(screen.getByText(`curl -sL ${globalThis.location.origin}`)).toBeInTheDocument()
    expect(fetchFn).toHaveBeenCalledWith('/api/game/board', expect.anything())
  })
})
