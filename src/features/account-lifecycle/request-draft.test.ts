import { describe, expect, it, vi } from 'vitest'
import { clearDraft, hasInput, readDraft, writeDraft } from './request-draft.ts'
import type { SavedDraft } from './request-draft.ts'
import { EMPTY_DRAFT } from './validation.ts'

const KEY = 'ndi2026.account-lifecycle.request-draft'
const FILLED: SavedDraft = {
  draft: {
    fullName: 'Amélie Roche',
    email: 'amelie@qg.fr',
    expeditionRole: 'medic',
    missionStart: '2026-12-10',
    missionEnd: '2026-12-20',
    equipment: ['medical-kit'],
    motivation: '',
  },
  step: 2,
}

function fakeStorage(initial: Readonly<Record<string, string>> = {}) {
  const items = new Map<string, string>(Object.entries(initial))
  return {
    items,
    getItem: vi.fn<(key: string) => string | null>((key) => items.get(key) ?? null),
    setItem: vi.fn<(key: string, value: string) => void>((key, value) => {
      items.set(key, value)
    }),
    removeItem: vi.fn<(key: string) => void>((key) => {
      items.delete(key)
    }),
  }
}

const refuse = () => {
  throw new Error('Accès au stockage refusé')
}

describe('request draft', () => {
  it('round-trips a filled draft and its step', () => {
    const storage = fakeStorage()
    writeDraft(storage, FILLED)
    expect(readDraft(storage)).toEqual(FILLED)
  })

  it('stores nothing for an empty draft and drops the previous one', () => {
    const storage = fakeStorage()
    writeDraft(storage, FILLED)
    writeDraft(storage, { draft: EMPTY_DRAFT, step: 0 })
    expect(storage.items.size).toBe(0)
  })

  it('removes the draft', () => {
    const storage = fakeStorage()
    writeDraft(storage, FILLED)
    clearDraft(storage)
    expect(readDraft(storage)).toBeNull()
  })

  const withDraft = (patch: Record<string, unknown>) => JSON.stringify({ ...FILLED, draft: { ...FILLED.draft, ...patch } })
  const textCases = (['fullName', 'email', 'missionStart', 'missionEnd', 'motivation'] as const).map(
    (field): [string, string] => [`${field} not text`, withDraft({ [field]: 4 })],
  )
  const INVALID: ReadonlyArray<[string, string]> = [
    ['not JSON', '{oops'],
    ['not an object', '3'],
    ['no draft', JSON.stringify({ step: 1 })],
    ['draft not an object', JSON.stringify({ draft: 'x', step: 1 })],
    ['unknown step', JSON.stringify({ ...FILLED, step: 3 })],
    ['step as text', JSON.stringify({ ...FILLED, step: '1' })],
    ...textCases,
    ['unknown role', withDraft({ expeditionRole: 'pirate' })],
    ['role not text', withDraft({ expeditionRole: 4 })],
    ['equipment not a list', withDraft({ equipment: 'gps-beacon' })],
    ['unknown equipment', withDraft({ equipment: ['jetpack'] })],
    ['equipment not text', withDraft({ equipment: [1] })],
  ]

  it('finds nothing when nothing was saved', () => {
    expect(readDraft(fakeStorage())).toBeNull()
  })

  it.each(INVALID)('ignores an invalid draft: %s', (_name, raw) => {
    expect(readDraft(fakeStorage({ [KEY]: raw }))).toBeNull()
  })

  it('accepts an empty role', () => {
    const saved = { ...FILLED, draft: { ...FILLED.draft, expeditionRole: '' as const } }
    expect(readDraft(fakeStorage({ [KEY]: JSON.stringify(saved) }))).toEqual(saved)
  })

  it('survives a storage that refuses every access', () => {
    const storage = fakeStorage()
    storage.getItem.mockImplementation(refuse)
    storage.setItem.mockImplementation(refuse)
    storage.removeItem.mockImplementation(refuse)
    expect(() => writeDraft(storage, FILLED)).not.toThrow()
    expect(() => clearDraft(storage)).not.toThrow()
    expect(readDraft(storage)).toBeNull()
  })

  it.each([
    ['empty', EMPTY_DRAFT, false],
    ['blank text', { ...EMPTY_DRAFT, fullName: '   ' }, false],
    ['text', { ...EMPTY_DRAFT, motivation: 'x' }, true],
    ['role', { ...EMPTY_DRAFT, expeditionRole: 'medic' as const }, true],
    ['equipment', { ...EMPTY_DRAFT, equipment: ['gps-beacon' as const] }, true],
  ])('hasInput: %s', (_name, draft, expected) => {
    expect(hasInput(draft)).toBe(expected)
  })
})
