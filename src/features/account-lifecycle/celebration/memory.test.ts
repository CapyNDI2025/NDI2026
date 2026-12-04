import { beforeEach, describe, expect, it } from 'vitest'
import { fakeStorage, throwingStorage } from '../../../test/fake-storage.ts'
import { hasCelebrated, markCelebrated, tabStorage } from './memory.ts'

describe('celebration memory', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('remembers each celebrated account separately', () => {
    const storage = fakeStorage()

    expect(hasCelebrated(storage, 'account-1')).toBe(false)
    markCelebrated(storage, 'account-1')

    expect(hasCelebrated(storage, 'account-1')).toBe(true)
    expect(hasCelebrated(storage, 'account-2')).toBe(false)
    expect(storage.setItem).toHaveBeenCalledWith('ndi2026.account-lifecycle.celebrated.account-1', 'true')
  })

  it('celebrates rather than fails when the storage is unavailable', () => {
    const storage = throwingStorage()

    expect(() => markCelebrated(storage, 'account-1')).not.toThrow()
    expect(hasCelebrated(storage, 'account-1')).toBe(false)
  })

  it('keeps the memory in the sessionStorage of the tab', () => {
    markCelebrated(tabStorage, 'account-1')

    expect(sessionStorage.getItem('ndi2026.account-lifecycle.celebrated.account-1')).toBe('true')
    expect(hasCelebrated(tabStorage, 'account-1')).toBe(true)
  })

  it('forgets a key of the tab on request, as the sign-out of the session needs', () => {
    markCelebrated(tabStorage, 'account-1')
    tabStorage.removeItem('ndi2026.account-lifecycle.celebrated.account-1')

    expect(hasCelebrated(tabStorage, 'account-1')).toBe(false)
  })
})
