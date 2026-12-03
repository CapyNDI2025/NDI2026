// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createIdSource } from './runtime.ts'

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('createIdSource', () => {
  it('returns identifiers in UUID v4 format', () => {
    const ids = createIdSource()

    expect(ids.next()).toMatch(UUID_V4)
  })

  it('returns a different identifier on each call', () => {
    const ids = createIdSource()

    const first = ids.next()
    const second = ids.next()

    expect(first).not.toBe(second)
  })
})
