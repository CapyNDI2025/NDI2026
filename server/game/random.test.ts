// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { between, pick, roll, seedOf } from './random.ts'

describe('seedOf', () => {
  it('hashes text with 32-bit FNV-1a', () => {
    expect(seedOf('')).toBe(0x811c9dc5)
    expect(seedOf('a')).toBe(0xe40c292c)
    expect(seedOf('a')).toBe(seedOf('a'))
    expect(seedOf('a')).not.toBe(seedOf('b'))
  })

  it('always gives an unsigned 32-bit integer', () => {
    for (const text of ['acc-1', 'acc-2', 'un compte très long '.repeat(20), 'é🐍']) {
      const seed = seedOf(text)
      expect(Number.isInteger(seed)).toBe(true)
      expect(seed).toBeGreaterThanOrEqual(0)
      expect(seed).toBeLessThan(2 ** 32)
    }
  })
})

describe('roll', () => {
  it('stays in [0, 1[ and repeats itself for the same arguments', () => {
    const draws = Array.from({ length: 1000 }, (_, index) => roll(seedOf('acc-1'), index, index % 17))

    for (const draw of draws) expect(draw >= 0 && draw < 1).toBe(true)
    expect(draws).toEqual(Array.from({ length: 1000 }, (_, index) => roll(seedOf('acc-1'), index, index % 17)))
    expect(new Set(draws).size).toBeGreaterThan(990)
  })

  it('changes with the seed, the day and the salt', () => {
    const base = roll(1, 2, 3)

    expect(roll(4, 2, 3)).not.toBe(base)
    expect(roll(1, 5, 3)).not.toBe(base)
    expect(roll(1, 2, 6)).not.toBe(base)
  })
})

describe('pick', () => {
  const items = ['a', 'b', 'c'] as const

  it('maps the draw onto the list, the top of the range included', () => {
    expect(pick(items, 0)).toBe('a')
    expect(pick(items, 0.5)).toBe('b')
    expect(pick(items, 0.9999)).toBe('c')
    expect(pick(items, 1)).toBe('c')
  })

  it('refuses an empty list', () => {
    expect(() => pick([], 0.5)).toThrow('liste vide')
  })
})

describe('between', () => {
  it('draws an integer from min to max included', () => {
    expect(between(0, 8, 30)).toBe(8)
    expect(between(0.9999, 8, 30)).toBe(30)
    expect(between(1, 8, 30)).toBe(30)
    expect(between(0.5, 0, 2)).toBe(1)
  })
})
