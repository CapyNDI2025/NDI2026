import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeStorage, throwingStorage } from '../../../test/fake-storage.ts'
import { Celebration } from './Celebration.tsx'

const ANNOUNCEMENT = "Compte activé, bienvenue dans l'expédition !"
const MEMORY_KEY = 'ndi2026.account-lifecycle.celebrated.account-1@0'

/** Frames pilotées à la main : `run(t)` joue les rappels en attente avec l'horodatage `t`. */
function stubFrames() {
  const pending = new Map<number, FrameRequestCallback>()
  let lastId = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    lastId += 1
    pending.set(lastId, callback)
    return lastId
  })
  const cancel = vi.fn<(id: number) => boolean>((id) => pending.delete(id))
  vi.stubGlobal('cancelAnimationFrame', cancel)
  const run = (now: number) => {
    const callbacks = [...pending.values()]
    pending.clear()
    callbacks.forEach((callback) => callback(now))
  }
  return { run, cancel, pending, lastId: () => lastId }
}

const stageOf = (root: HTMLElement) => root.querySelector<HTMLElement>('[aria-hidden="true"]')!
const particleStyles = (root: HTMLElement) => [...stageOf(root).querySelectorAll('span')].map((span) => span.style.cssText)

describe('Celebration', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('announces the activation in a polite region once it is in place and rains decorative glitter and confetti', async () => {
    stubFrames()
    const storage = fakeStorage()
    const { container } = render(<Celebration accountId="account-1" createdAt={0} fresh storage={storage} />)

    expect(container.querySelector('[aria-live="polite"]')).toBeEmptyDOMElement()
    expect(await screen.findByText(ANNOUNCEMENT)).toHaveAttribute('aria-live', 'polite')
    expect(stageOf(container).querySelectorAll('span')).toHaveLength(72)
    expect(storage.setItem).toHaveBeenCalledWith(MEMORY_KEY, 'true')
  })

  it('moves the particles with transform and opacity, then hides the stage once they are all gone', () => {
    const frames = stubFrames()
    const { container } = render(<Celebration accountId="account-1" createdAt={0} fresh storage={fakeStorage()} />)
    const particle = stageOf(container).querySelector('span')!

    frames.run(1000)
    expect(particle.style.transform).toMatch(/^translate3d\(/)
    expect(particle.style.opacity).not.toBe('')
    for (let now = 1050; frames.pending.size > 0 && now < 5000; now += 50) {
      frames.run(now)
    }

    expect(stageOf(container).hidden).toBe(true)
    expect(particle.style.opacity).toBe('0')
    // La pluie entière, sans raccourci : le pas de physique est plafonné à 50 ms, donc une cinquantaine de frames
    // où jsdom réécrit le style de 72 éclats. ~0,8 s seul, plus de 5 s sous charge : marge locale, délai global inchangé.
  }, 15_000)

  it('keeps running across re-renders and cancels the scheduled frame on unmount', () => {
    const frames = stubFrames()
    const props = { accountId: 'account-1', createdAt: 0, fresh: true, storage: fakeStorage() }
    const { rerender, unmount } = render(<Celebration {...props} />)

    frames.run(0)
    rerender(<Celebration {...props} />)
    expect(frames.cancel).not.toHaveBeenCalled()
    expect(frames.pending.size).toBe(1)

    unmount()
    expect(frames.cancel).toHaveBeenCalledWith(frames.lastId())
    expect(frames.pending.size).toBe(0)
  })

  it('draws the same shower for the same account and another one for another account', () => {
    stubFrames()
    const first = render(<Celebration accountId="account-1" createdAt={0} fresh storage={fakeStorage()} />)
    const shower = particleStyles(first.container)

    expect(particleStyles(render(<Celebration accountId="account-1" createdAt={0} fresh storage={fakeStorage()} />).container)).toEqual(shower)
    expect(particleStyles(render(<Celebration accountId="account-2" createdAt={0} fresh storage={fakeStorage()} />).container)).not.toEqual(shower)
  })

  it.each([
    ['the account is not freshly activated', false, {}],
    ['the account was already celebrated in this tab', true, { [MEMORY_KEY]: 'true' }],
  ])('stays silent when %s', (_, fresh, initial) => {
    const storage = fakeStorage(initial)
    const { container } = render(<Celebration accountId="account-1" createdAt={0} fresh={fresh} storage={storage} />)

    expect(container).toBeEmptyDOMElement()
    expect(storage.setItem).not.toHaveBeenCalled()
  })

  it('celebrates again a demo account recreated with the same id by a reset', () => {
    stubFrames()
    const storage = fakeStorage({ [MEMORY_KEY]: 'true' })
    const { container } = render(<Celebration accountId="account-1" createdAt={1} fresh storage={storage} />)

    expect(stageOf(container)).toBeInTheDocument()
    expect(storage.setItem).toHaveBeenCalledWith('ndi2026.account-lifecycle.celebrated.account-1@1', 'true')
  })

  it('shows a static sparkling badge instead of any motion under prefers-reduced-motion', async () => {
    const frames = stubFrames()
    const matchMedia = vi.fn<(query: string) => Pick<MediaQueryList, 'matches'>>(() => ({ matches: true }))
    vi.stubGlobal('matchMedia', matchMedia)
    const { container } = render(<Celebration accountId="account-1" createdAt={0} fresh storage={fakeStorage()} />)

    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
    const badge = screen.getByText('Compte activé')
    expect(badge).toHaveAttribute('aria-hidden', 'true')
    expect(badge.querySelector('svg')).toBeInTheDocument()
    expect([...container.querySelectorAll('span')]).toEqual([badge])
    expect(frames.pending.size).toBe(0)
    expect(await screen.findByText(ANNOUNCEMENT)).toBeInTheDocument()
  })

  it('rains when motion is allowed', () => {
    const frames = stubFrames()
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    const { container } = render(<Celebration accountId="account-1" createdAt={0} fresh storage={fakeStorage()} />)

    expect(stageOf(container).querySelectorAll('span')).toHaveLength(72)
    expect(frames.pending.size).toBe(1)
  })

  it('still celebrates when the storage is unavailable', async () => {
    stubFrames()
    render(<Celebration accountId="account-1" createdAt={0} fresh storage={throwingStorage()} />)

    expect(await screen.findByText(ANNOUNCEMENT)).toBeInTheDocument()
  })

  it('remembers the celebration in the sessionStorage of the tab by default', () => {
    stubFrames()
    render(<Celebration accountId="account-1" createdAt={0} fresh />).unmount()
    const { container } = render(<Celebration accountId="account-1" createdAt={0} fresh />)

    expect(sessionStorage.getItem(MEMORY_KEY)).toBe('true')
    expect(container).toBeEmptyDOMElement()
  })
})
