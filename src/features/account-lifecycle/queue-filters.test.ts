import { describe, expect, it } from 'vitest'
import { HOUR_MS, MINUTE_MS } from './config.ts'
import { NOW, makeAccount, makeRequest } from '../../test/lifecycle-fixtures.ts'
import {
  type SlaLevel,
  type SortMode,
  matchesQuery,
  normalizeText,
  resultsLabel,
  slaLevel,
  sortAccounts,
  waitingInfo,
} from './queue-filters.ts'

const lea = makeAccount({ id: 'acc-lea', createdAt: NOW - 3 * HOUR_MS })
const noe = makeAccount({
  id: 'acc-noe',
  createdAt: NOW - HOUR_MS,
  login: 'noe.petit',
  request: makeRequest({ fullName: 'Noé Petit', email: 'noe@base.example' }),
})
const zoe = makeAccount({ id: 'acc-zoe', createdAt: NOW - 9 * HOUR_MS, request: makeRequest({ fullName: 'Zoé Adam' }) })

describe('normalizeText', () => {
  it('lowercases, strips accents and trims', () => {
    expect(normalizeText('  ÉLÉONORE Çà  ')).toBe('eleonore ca')
  })
})

describe('matchesQuery', () => {
  it.each([
    ['léa', true],
    ['LEA', true],
    ['expedition.example', true],
    ['acc-lea', true],
    ['noe.petit', false],
    ['lea martin', true],
    ['martin lea', true],
    ['lea dupont', false],
    ['', true],
    ['   ', true],
  ])('matches %j -> %s for Léa', (query, expected) => {
    expect(matchesQuery(lea, query)).toBe(expected)
  })

  it('also searches the login once assigned', () => {
    expect(matchesQuery(noe, 'noe.petit')).toBe(true)
    expect(matchesQuery(noe, 'NOÉ')).toBe(true)
  })
})

describe('sortAccounts', () => {
  it.each<[SortMode, readonly string[]]>([
    ['oldest', ['acc-zoe', 'acc-lea', 'acc-noe']],
    ['newest', ['acc-noe', 'acc-lea', 'acc-zoe']],
    ['name', ['acc-lea', 'acc-noe', 'acc-zoe']],
  ])('sorts by %s', (mode, ids) => {
    expect(sortAccounts([lea, noe, zoe], mode).map((account) => account.id)).toEqual(ids)
  })

  it('does not mutate its input and keeps ties in input order', () => {
    const twin = makeAccount({ id: 'twin', createdAt: lea.createdAt })
    const input = [twin, lea]
    expect(sortAccounts(input, 'oldest')).toEqual([twin, lea])
    expect(input).toEqual([twin, lea])
  })
})

describe('slaLevel', () => {
  it.each<[number, SlaLevel]>([
    [0, 'ok'],
    [4 * HOUR_MS - 1, 'ok'],
    [4 * HOUR_MS, 'warn'],
    [24 * HOUR_MS, 'warn'],
    [24 * HOUR_MS + 1, 'late'],
  ])('%i ms -> %s', (elapsed, level) => {
    expect(slaLevel(elapsed)).toBe(level)
  })
})

describe('waitingInfo', () => {
  it('describes how long a pending request has been waiting', () => {
    const account = makeAccount({ createdAt: NOW - 2 * HOUR_MS - 14 * MINUTE_MS })
    expect(waitingInfo(account, NOW)).toEqual({ text: 'en attente depuis 2 h 14 min', level: 'ok' })
  })

  it('also covers requests under review, with the amber and red levels', () => {
    const review = makeAccount({ status: 'in_review', createdAt: NOW - 5 * HOUR_MS })
    expect(waitingInfo(review, NOW)?.level).toBe('warn')
    expect(waitingInfo(makeAccount({ createdAt: NOW - 30 * HOUR_MS }), NOW)).toEqual({
      text: 'en attente depuis 1 j 6 h',
      level: 'late',
    })
  })

  it('says « moins d’une minute » for a fresh request, even if the clock went backwards', () => {
    expect(waitingInfo(makeAccount(), NOW)?.text).toBe("en attente depuis moins d'une minute")
    expect(waitingInfo(makeAccount(), NOW - HOUR_MS)?.text).toBe("en attente depuis moins d'une minute")
  })

  it.each(['paused', 'rejected', 'active', 'closure_scheduled', 'closed'] as const)('is null for %s', (status) => {
    expect(waitingInfo(makeAccount({ status }), NOW)).toBeNull()
  })
})

describe('resultsLabel', () => {
  it.each([
    [0, 'Aucune demande affichée'],
    [1, '1 demande affichée'],
    [3, '3 demandes affichées'],
  ])('%i -> %s', (count, label) => {
    expect(resultsLabel(count)).toBe(label)
  })
})
