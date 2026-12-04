import { vi } from 'vitest'

/** Faux `Storage` en mémoire dont chaque méthode est un espion. */
export function fakeStorage(initial: Readonly<Record<string, string>> = {}) {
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

/** Faux `Storage` dont tous les accès échouent (quota, accès bloqué). */
export function throwingStorage(): ReturnType<typeof fakeStorage> {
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
