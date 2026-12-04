import { describe, expect, it } from 'vitest'
import { commitsOf, commitTime, parseRawCommits } from './commits.ts'
import type { Commit, RawCommit } from './commits.ts'

function raw(sha: string, parents: readonly string[], date: string): RawCommit {
  return { sha, parents, date: `2026-12-03T${date}:00Z`, subject: `feat(log): commit ${sha}` }
}

/**
 * main : a0 ─ d1 (PR 1 : b1, b2) ─ d2 (PR 2 : c1, c2, qui a récupéré main par le merge e1) ─ d3 (2ᵉ parent hors historique).
 * Les commits sont volontairement dans le désordre, comme une extraction tronquée pourrait les livrer.
 */
const HISTORY: readonly RawCommit[] = [
  raw('d3d3d3d', ['d2d2d2d', 'f0f0f0f'], '23:50'),
  raw('c2c2c2c', ['e1e1e1e'], '23:20'),
  raw('d2d2d2d', ['d1d1d1d', 'c2c2c2c'], '23:40'),
  raw('e1e1e1e', ['c1c1c1c', 'd1d1d1d'], '23:10'),
  raw('b1b1b1b', ['a0a0a0a'], '22:00'),
  raw('c1c1c1c', ['a0a0a0a'], '22:10'),
  raw('d1d1d1d', ['a0a0a0a', 'b2b2b2b'], '23:00'),
  raw('b2b2b2b', ['b1b1b1b'], '22:30'),
  raw('a0a0a0a', [], '21:00'),
]

const GRAPH = parseRawCommits(HISTORY)

const shasOf = (commits: readonly Commit[]) => commits.map((commit) => commit.sha)

describe('parseRawCommits', () => {
  it('indexes valid commits by sha', () => {
    expect(GRAPH.size).toBe(HISTORY.length)
    expect(GRAPH.get('d1d1d1d')).toEqual({
      sha: 'd1d1d1d',
      shortSha: 'd1d1d1d',
      parents: ['a0a0a0a', 'b2b2b2b'],
      date: Date.UTC(2026, 11, 3, 23, 0),
      subject: 'feat(log): commit d1d1d1d',
    })
  })

  it.each([null, 'texte', { commits: [] }])('gives an empty history for the invalid document %j', (json) => {
    expect(parseRawCommits(json).size).toBe(0)
  })

  it.each([
    ['null', null],
    ['no parents', { sha: 'a0a0a0a', date: '2026-12-03T21:00:00Z', subject: 'init' }],
    ['a parent that is not a sha', raw('a0a0a0a', ['main'], '21:00')],
    ['an unreadable date', { ...raw('a0a0a0a', [], '21:00'), date: 'hier' }],
  ])('skips a commit with %s', (_label, invalid) => {
    expect([...parseRawCommits([invalid, HISTORY[0]]).keys()]).toEqual(['d3d3d3d'])
  })
})

describe('commitsOf', () => {
  it.each([
    ['the commits of the merged branch, oldest first', 'd1d1d1d', ['b1b1b1b', 'b2b2b2b']],
    ['the branch commits but neither main nor the merge of main into the branch', 'd2d2d2d', ['c1c1c1c', 'c2c2c2c']],
    ['nothing when the merged parent is outside the truncated history', 'd3d3d3d', []],
    ['nothing for a commit that is not a merge', 'b2b2b2b', []],
    ['nothing for an unknown merge', 'f0f0f0f', []],
  ])('gives %s', (_label, merge, expected) => {
    expect(shasOf(commitsOf(GRAPH, merge))).toEqual(expected)
  })

  it('stops at the edge of a history truncated below the first parent', () => {
    const truncated = parseRawCommits([raw('d1d1d1d', ['a0a0a0a', 'b2b2b2b'], '23:00'), ...HISTORY.slice(-2, -1)])

    expect(shasOf(commitsOf(truncated, 'd1d1d1d'))).toEqual(['b2b2b2b'])
  })
})

describe('commitTime', () => {
  /** 3 décembre, 23:40 à Paris. */
  const deployedAt = Date.UTC(2026, 11, 3, 22, 40)

  it('gives the time of a commit of the deployment day in Paris', () => {
    expect(commitTime(Date.UTC(2026, 11, 3, 22, 10), deployedAt)).toBe('23:10')
  })

  it('adds the date of a commit from another day in Paris', () => {
    expect(commitTime(Date.UTC(2026, 11, 3, 23, 20), deployedAt)).toBe('4 déc. 2026, 00:20')
  })
})
