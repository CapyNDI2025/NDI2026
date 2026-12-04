import { afterEach, describe, expect, it, vi } from 'vitest'
import { isInAppNavigation, navigateTo } from './navigation.ts'

/** Les `popstate` émis pendant `run`. */
function popsDuring(run: () => void): PopStateEvent[] {
  const onPop = vi.fn<(event: PopStateEvent) => void>()
  window.addEventListener('popstate', onPop)
  run()
  window.removeEventListener('popstate', onPop)
  return onPop.mock.calls.map(([event]) => event)
}

describe('navigateTo', () => {
  afterEach(() => window.history.pushState({}, '', '/'))

  it('pushes the path and notifies the router through a popstate marked as in-app', () => {
    const pops = popsDuring(() => navigateTo('/log'))

    expect(pops.map(isInAppNavigation)).toEqual([true])
    expect(window.location.pathname).toBe('/log')
  })

  it('tells a back or forward of the browser apart from an in-app navigation', () => {
    expect(isInAppNavigation(new PopStateEvent('popstate', { state: {} }))).toBe(false)
  })

  it('leaves the history alone when the path is already the current page', () => {
    const before = window.history.length

    expect(popsDuring(() => navigateTo('/'))).toHaveLength(0)
    expect(window.history.length).toBe(before)
  })
})
