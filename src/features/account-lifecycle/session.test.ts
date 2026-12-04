import { describe, expect, it, vi } from 'vitest'
import { fakeStorage, throwingStorage } from '../../test/fake-storage.ts'
import { SESSION_KEY } from './config.ts'
import { readSession, subscribeSession, writeSession } from './session.ts'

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

describe('subscribeSession', () => {
  it('notifies the same tab of every sign-in and sign-out until unsubscribed', () => {
    const storage = fakeStorage()
    const listener = vi.fn<() => void>()
    const unsubscribe = subscribeSession(listener)

    writeSession(storage, { userId: 'member-1' })
    writeSession(storage, null)
    expect(listener).toHaveBeenCalledTimes(2)

    unsubscribe()
    writeSession(storage, { userId: 'member-1' })
    expect(listener).toHaveBeenCalledTimes(2)
  })
})
