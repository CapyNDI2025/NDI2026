import { describe, expect, it } from 'vitest'
import { NOW, makeAccount } from '../../test/lifecycle-fixtures.ts'
import { groupByStatus } from './queue.ts'

describe('groupByStatus', () => {
  it('returns an empty list for every status when there is no account', () => {
    const groups = groupByStatus([])

    expect(Object.keys(groups)).toHaveLength(7)
    expect(Object.values(groups).every((list) => list.length === 0)).toBe(true)
  })

  it('groups accounts by status', () => {
    const groups = groupByStatus([
      makeAccount({ id: 'a', status: 'submitted' }),
      makeAccount({ id: 'b', status: 'paused' }),
      makeAccount({ id: 'c', status: 'submitted' }),
    ])

    expect(groups.submitted.map((a) => a.id)).toEqual(['a', 'c'])
    expect(groups.paused.map((a) => a.id)).toEqual(['b'])
    expect(groups.closed).toEqual([])
  })

  it('sorts each group by most recent update first without mutating the input', () => {
    const input = [
      makeAccount({ id: 'old', updatedAt: NOW - 2000 }),
      makeAccount({ id: 'new', updatedAt: NOW }),
      makeAccount({ id: 'mid', updatedAt: NOW - 1000 }),
    ]

    expect(groupByStatus(input).submitted.map((a) => a.id)).toEqual(['new', 'mid', 'old'])
    expect(input.map((a) => a.id)).toEqual(['old', 'new', 'mid'])
  })
})
