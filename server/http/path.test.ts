// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { pathOf } from './path.ts'

describe('pathOf', () => {
  it.each([
    ['/api/lifecycle/state', '/api/lifecycle/state'],
    ['/api/lifecycle/state?debug=1', '/api/lifecycle/state'],
    ['/assets/app.js#top', '/assets/app.js'],
    ['/a?b#c?d', '/a'],
    ['?only=query', ''],
    ['', ''],
  ])('keeps only the path of %j', (url, expected) => {
    expect(pathOf(url)).toBe(expected)
  })
})
