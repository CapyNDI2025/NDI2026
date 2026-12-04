import { describe, expect, it } from 'vitest'
import { ADA } from '../../test/curl-board.ts'
import { parseBoard } from './board.ts'

describe('parseBoard', () => {
  it('reads the leaderboard served by the terminal', () => {
    const calm = { ...ADA, number: 5, incident: null, phase: 'mission-over' }

    expect(parseBoard({ adventurers: [ADA, calm] })).toEqual([ADA, calm])
    expect(parseBoard({ adventurers: [] })).toEqual([])
  })

  it.each([
    ['nothing', null],
    ['a string', 'board'],
    ['an object without adventurers', { runs: [] }],
    ['adventurers that are not a list', { adventurers: 'Ada' }],
    ['a row that is not an object', { adventurers: [null] }],
    ['a row with a text day', { adventurers: [{ ...ADA, day: '2' }] }],
    ['a row without a name', { adventurers: [{ ...ADA, name: undefined }] }],
    ['a row with an unknown phase', { adventurers: [{ ...ADA, phase: 'constructor' }] }],
    ['a row with a numeric incident', { adventurers: [{ ...ADA, incident: 3 }] }],
  ])('refuses %s', (_label, body) => {
    expect(parseBoard(body)).toBeNull()
  })
})
