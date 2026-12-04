import { describe, expect, it } from 'vitest'
import { formatTime, groupByDay, parseRawMerges, parseRevision, TYPE_LABELS } from './changelog.ts'
import type { DeployEntry, RawMerge } from './changelog.ts'

const SHA = '8c116730d05ce79a738a61ce32f532a305fe6f10'

function rawMerge(overrides: Partial<RawMerge> = {}): RawMerge {
  return {
    sha: SHA,
    date: '2026-12-04T00:15:03+01:00',
    subject: 'Merge pull request #42 from CapyNDI2025/test/lifecycle-journey',
    body: 'test(lifecycle): cover the whole access journey',
    ...overrides,
  }
}

/** Unique entrée obtenue pour un merge dont seuls certains champs changent. */
function entryOf(overrides: Partial<RawMerge>): DeployEntry {
  const [entry] = parseRawMerges([rawMerge(overrides)])
  return entry!
}

describe('parseRawMerges', () => {
  it('turns a pull request merge into a deploy entry', () => {
    expect(parseRawMerges([rawMerge()])).toEqual([
      {
        sha: SHA,
        shortSha: '8c11673',
        date: Date.UTC(2026, 11, 3, 23, 15, 3),
        pr: 42,
        branch: 'test/lifecycle-journey',
        title: 'cover the whole access journey',
        type: 'test',
        scope: 'lifecycle',
        breaking: false,
      },
    ])
  })

  it.each([null, undefined, 'texte', 42, { merges: [] }])('gives an empty journal for the invalid document %j', (json) => {
    expect(parseRawMerges(json)).toEqual([])
  })

  it.each([
    ['null', null],
    ['a string', 'merge'],
    ['a missing body', { sha: SHA, date: '2026-12-04T00:15:03+01:00', subject: 'Merge' }],
    ['a sha that is not hexadecimal', rawMerge({ sha: 'not-a-sha' })],
    ['a numeric sha', { ...rawMerge(), sha: 42 }],
    ['an unreadable date', rawMerge({ date: 'hier soir' })],
    ['a numeric date', { ...rawMerge(), date: 1 }],
    ['a numeric subject', { ...rawMerge(), subject: 1 }],
  ])('skips an entry with %s and keeps the valid ones', (_label, invalid) => {
    expect(parseRawMerges([invalid, rawMerge()])).toHaveLength(1)
  })

  it('takes the title from the first line of the body', () => {
    expect(entryOf({ body: 'fix(server): trust the proxy\n\nDétails de la PR' }).title).toBe('trust the proxy')
  })

  it('falls back on the subject of a merge that is not a pull request', () => {
    expect(entryOf({ subject: "Merge branch 'hotfix' into main", body: '' })).toMatchObject({
      pr: null,
      branch: null,
      type: 'other',
      scope: null,
      title: "Merge branch 'hotfix' into main",
    })
  })

  it.each([
    ['Merge pull request #12 from feature-x', 12, 'feature-x'],
    ['Merge pull request #pr from Org/feat/x', null, null],
    ['Merge pull request # from Org/feat/x', null, null],
    ['Merge pull request #12', null, null],
  ])('reads the pull request of the subject "%s"', (subject, pr, branch) => {
    expect(entryOf({ subject })).toMatchObject({ pr, branch })
  })

  it.each([
    ['feat(namib-pulse): validate steps', 'feat', 'namib-pulse', false, 'validate steps'],
    ['fix: patch the clock', 'fix', null, false, 'patch the clock'],
    ['feat(api)!: drop the v1 routes', 'feat', 'api', true, 'drop the v1 routes'],
    ['refactor!: rename the store', 'refactor', null, true, 'rename the store'],
    ['kaizen(night): record iteration 4', 'other', 'night', false, 'record iteration 4'],
    ['Update the README', 'other', null, false, 'Update the README'],
    ['Feat: capitalised type', 'other', null, false, 'Feat: capitalised type'],
    ['feat(scope: unclosed', 'other', null, false, 'feat(scope: unclosed'],
    ['feat(): empty scope', 'other', null, false, 'feat(): empty scope'],
    ['Feat(ui): capitalised type', 'other', null, false, 'Feat(ui): capitalised type'],
    [': no type', 'other', null, false, ': no type'],
  ])('parses the Conventional Commits title "%s"', (body, type, scope, breaking, title) => {
    expect(entryOf({ body })).toMatchObject({ type, scope, breaking, title })
  })
})

describe('TYPE_LABELS', () => {
  it('labels each type in French, build and CI sharing the software factory', () => {
    expect(TYPE_LABELS.feat).toBe('Nouveauté')
    expect(TYPE_LABELS.build).toBe(TYPE_LABELS.ci)
    expect(TYPE_LABELS.other).toBe('Autre')
  })
})

describe('parseRevision', () => {
  it.each([
    [{ status: 'ok', revision: SHA }, SHA],
    [{ status: 'ok', revision: 42 }, null],
    [{ status: 'ok' }, null],
    [null, null],
    ['ok', null],
  ])('reads the revision of %j', (health, expected) => {
    expect(parseRevision(health)).toBe(expected)
  })
})

describe('formatTime', () => {
  it('formats the time of day in Paris', () => {
    expect(formatTime(Date.UTC(2026, 11, 4, 2, 0))).toBe('03:00')
  })
})

function shasByDay(groups: ReturnType<typeof groupByDay>) {
  return groups.map(({ day, entries }) => [day, entries.map((entry) => entry.shortSha)])
}

describe('groupByDay', () => {
  const late = entryOf({ date: '2026-12-03T23:30:00Z', sha: 'aaaaaaa' })
  const morning = entryOf({ date: '2026-12-04T08:00:00Z', sha: 'bbbbbbb' })
  const evening = entryOf({ date: '2026-12-03T18:00:00Z', sha: 'ccccccc' })

  it('groups by day in Paris, most recent first, whatever the input order', () => {
    expect(shasByDay(groupByDay([evening, late, morning]))).toEqual([
      ['2026-12-04', ['bbbbbbb', 'aaaaaaa']],
      ['2026-12-03', ['ccccccc']],
    ])
  })

  it('groups in the requested time zone', () => {
    expect(shasByDay(groupByDay([evening, late, morning], 'UTC'))).toEqual([
      ['2026-12-04', ['bbbbbbb']],
      ['2026-12-03', ['aaaaaaa', 'ccccccc']],
    ])
  })

  it('gives no group for an empty journal', () => {
    expect(groupByDay([])).toEqual([])
  })
})
