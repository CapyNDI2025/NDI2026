import { describe, expect, it } from 'vitest'
import { isAccessRoute } from './route.ts'

describe('isAccessRoute', () => {
  it.each([
    ['/acces', true],
    ['/acces/x', true],
    ['/accessoires', false],
    ['/', false],
  ])('%s → %s', (pathname, expected) => {
    expect(isAccessRoute(pathname)).toBe(expected)
  })
})
