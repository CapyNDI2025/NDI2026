import { describe, expect, it } from 'vitest'
import type { ChangeType, DeployEntry } from './changelog.ts'
import { filterEntries, isSelected, parseTypes, shownMessage, toggleType, typeCounts, withTypes } from './filter.ts'

function entry(type: ChangeType, n: number): DeployEntry {
  return { sha: `${n}`.repeat(7), shortSha: `${n}`.repeat(7), date: n, pr: null, branch: null, title: `t${n}`, type, scope: null, breaking: false }
}

const ENTRIES = [entry('fix', 1), entry('feat', 2), entry('build', 3), entry('fix', 4), entry('ci', 5)]
const types = (list: readonly DeployEntry[]) => list.map((item) => item.type)

describe('typeCounts', () => {
  it('counts the present types in label order and merges the types sharing a label under the first', () => {
    expect(typeCounts(ENTRIES)).toEqual([
      { type: 'feat', label: 'Nouveauté', count: 1 },
      { type: 'fix', label: 'Correctif', count: 2 },
      { type: 'ci', label: 'Usine logicielle', count: 2 },
    ])
  })

  it('merges under the first type even when only the later one is present, and is empty without entries', () => {
    expect(typeCounts([entry('build', 1)])).toEqual([{ type: 'ci', label: 'Usine logicielle', count: 1 }])
    expect(typeCounts([])).toEqual([])
  })
})

describe('filterEntries', () => {
  it('keeps everything when nothing is selected', () => {
    expect(filterEntries(ENTRIES, new Set())).toBe(ENTRIES)
  })

  it('keeps the entries of any selected type, in order', () => {
    expect(types(filterEntries(ENTRIES, new Set<ChangeType>(['fix', 'feat'])))).toEqual(['fix', 'feat', 'fix'])
  })

  it('treats the types sharing a label as one', () => {
    expect(types(filterEntries(ENTRIES, new Set<ChangeType>(['ci'])))).toEqual(['build', 'ci'])
    expect(types(filterEntries(ENTRIES, new Set<ChangeType>(['build'])))).toEqual(['build', 'ci'])
  })
})

describe('toggleType', () => {
  it('adds a type, then removes it, without touching the previous selection', () => {
    const none: ReadonlySet<ChangeType> = new Set()
    const fix = toggleType(none, 'fix')
    const both = toggleType(fix, 'feat')

    expect(Array.from(fix)).toEqual(['fix'])
    expect(Array.from(both)).toEqual(['fix', 'feat'])
    expect(Array.from(toggleType(both, 'fix'))).toEqual(['feat'])
    expect(none.size).toBe(0)
  })

  it('removes a type by its label, whichever of the sharing types was chosen', () => {
    expect(toggleType(new Set<ChangeType>(['build']), 'ci').size).toBe(0)
    expect(isSelected(new Set<ChangeType>(['build']), 'ci')).toBe(true)
    expect(isSelected(new Set<ChangeType>(['fix']), 'ci')).toBe(false)
  })
})

describe('shownMessage', () => {
  it.each([
    [0, '0 déploiement affiché'],
    [1, '1 déploiement affiché'],
    [12, '12 déploiements affichés'],
  ])('announces %i as "%s"', (count, message) => {
    expect(shownMessage(count)).toBe(message)
  })
})

describe('parseTypes', () => {
  it.each([
    ['?type=feat,fix', ['feat', 'fix']],
    ['?a=1&type=docs', ['docs']],
    ['?type=feat,nope,,toString', ['feat']],
    ['?type=', []],
    ['', []],
  ])('reads %j as %j', (search, expected) => {
    expect(Array.from(parseTypes(search))).toEqual(expected)
  })
})

describe('withTypes', () => {
  it('writes the selection with plain commas and keeps the other parameters', () => {
    expect(withTypes('', new Set<ChangeType>(['feat', 'fix']))).toBe('?type=feat,fix')
    expect(withTypes('?a=1&type=docs', new Set<ChangeType>(['fix']))).toBe('?a=1&type=fix')
  })

  it('drops the parameter when nothing is selected', () => {
    expect(withTypes('?type=fix', new Set())).toBe('')
    expect(withTypes('?a=1&type=fix', new Set())).toBe('?a=1')
  })
})
