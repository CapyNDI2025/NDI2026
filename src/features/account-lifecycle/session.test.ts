import { describe, expect, it, vi } from 'vitest'
import { SESSION_KEY } from './config.ts'
import { readSession, writeSession } from './session.ts'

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

function throwingStorage(): ReturnType<typeof fakeStorage> {
  const storage = fakeStorage()
  storage.getItem.mockImplementation(() => {
    throw new Error('Accès au stockage refusé')
  })
  storage.setItem.mockImplementation(() => {
    throw new Error('QuotaExceededError')
  })
  storage.removeItem.mockImplementation(() => {
    throw new Error('Accès au stockage refusé')
  })
  return storage
}

describe('readSession', () => {
  it('returns the stored session', () => {
    const storage = fakeStorage({ [SESSION_KEY]: JSON.stringify({ userId: 'member-1' }) })

    expect(readSession(storage)).toEqual({ userId: 'member-1' })
    expect(storage.getItem).toHaveBeenCalledWith(SESSION_KEY)
  })

  it('returns null when nothing is stored', () => {
    expect(readSession(fakeStorage())).toBeNull()
  })

  it('returns null for invalid JSON', () => {
    expect(readSession(fakeStorage({ [SESSION_KEY]: '{pas du json' }))).toBeNull()
  })

  it('returns null when the object has no userId', () => {
    expect(readSession(fakeStorage({ [SESSION_KEY]: JSON.stringify({ role: 'admin' }) }))).toBeNull()
  })

  it('returns null when userId is empty or blank', () => {
    expect(readSession(fakeStorage({ [SESSION_KEY]: JSON.stringify({ userId: '' }) }))).toBeNull()
    expect(readSession(fakeStorage({ [SESSION_KEY]: JSON.stringify({ userId: '   ' }) }))).toBeNull()
  })

  it('returns null when userId is not a string', () => {
    expect(readSession(fakeStorage({ [SESSION_KEY]: JSON.stringify({ userId: 42 }) }))).toBeNull()
  })

  it('returns null when the stored JSON is null or a primitive', () => {
    expect(readSession(fakeStorage({ [SESSION_KEY]: 'null' }))).toBeNull()
    expect(readSession(fakeStorage({ [SESSION_KEY]: '"member-1"' }))).toBeNull()
  })

  it('returns only the userId, ignoring extra fields', () => {
    const storage = fakeStorage({
      [SESSION_KEY]: JSON.stringify({ userId: 'lead-1', legacy: true }),
    })

    expect(readSession(storage)).toStrictEqual({ userId: 'lead-1' })
  })

  it('returns null when the storage cannot be read', () => {
    expect(readSession(throwingStorage())).toBeNull()
  })
})

describe('writeSession', () => {
  it('stores the session as JSON under SESSION_KEY', () => {
    const storage = fakeStorage()

    writeSession(storage, { userId: 'member-1' })

    expect(storage.setItem).toHaveBeenCalledWith(SESSION_KEY, JSON.stringify({ userId: 'member-1' }))
    expect(readSession(storage)).toEqual({ userId: 'member-1' })
  })

  it('removes the stored session when given null', () => {
    const storage = fakeStorage({ [SESSION_KEY]: JSON.stringify({ userId: 'member-1' }) })

    writeSession(storage, null)

    expect(storage.removeItem).toHaveBeenCalledWith(SESSION_KEY)
    expect(storage.setItem).not.toHaveBeenCalled()
    expect(readSession(storage)).toBeNull()
  })

  it('does not throw when the quota is exceeded', () => {
    const storage = throwingStorage()

    expect(() => {
      writeSession(storage, { userId: 'member-1' })
    }).not.toThrow()
    expect(storage.setItem).toHaveBeenCalledOnce()
  })

  it('does not throw when the removal fails', () => {
    const storage = throwingStorage()

    expect(() => {
      writeSession(storage, null)
    }).not.toThrow()
    expect(storage.removeItem).toHaveBeenCalledOnce()
  })
})
