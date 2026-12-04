import { afterEach, describe, expect, it, vi } from 'vitest'
import { navigateTo } from './navigation.ts'

/** Compte les `popstate` émis pendant `run`. */
function popsDuring(run: () => void): number {
  const onPop = vi.fn<() => void>()
  window.addEventListener('popstate', onPop)
  run()
  window.removeEventListener('popstate', onPop)
  return onPop.mock.calls.length
}

describe('navigateTo', () => {
  afterEach(() => window.history.pushState({}, '', '/'))

  it('pushes the path and notifies the router through popstate', () => {
    expect(popsDuring(() => navigateTo('/log'))).toBe(1)
    expect(window.location.pathname).toBe('/log')
  })

  it('leaves the history alone when the path is already the current page', () => {
    const before = window.history.length

    expect(popsDuring(() => navigateTo('/'))).toBe(0)
    expect(window.history.length).toBe(before)
  })
})
