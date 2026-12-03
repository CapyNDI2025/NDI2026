import { afterEach, describe, expect, it, vi } from 'vitest'
import { randomId } from './ids.ts'

describe('randomId', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('formats 16 random bytes as 32 hex digits, without crypto.randomUUID (secure contexts only)', () => {
    vi.stubGlobal('crypto', { getRandomValues: (bytes: Uint8Array) => bytes.map((_, index) => index * 17) })

    expect(randomId()).toBe('00112233445566778899aabbccddeeff')
  })

  it('draws a new identifier on each call', () => {
    expect(randomId()).not.toBe(randomId())
  })
})
