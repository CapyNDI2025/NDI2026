export interface TabStoreOptions<T> {
  readonly storageKey: string
  readonly channelName: string
  readonly isValid: (value: unknown) => value is T
  readonly fallback: () => T
}

export interface TabStore<T> {
  readonly load: () => T
  readonly publish: (value: T) => void
  readonly subscribe: (onValue: (value: T) => void) => () => void
}

function tryParse<T>(raw: string | null, isValid: (value: unknown) => value is T): T | null {
  if (!raw) {
    return null
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    return isValid(parsed) ? parsed : null
  } catch (error) {
    console.warn('[tab-sync] Invalid JSON payload ignored', error)
    return null
  }
}

/** Creates a cross-tab synchronised state store backed by localStorage and BroadcastChannel. */
export function createTabStore<T>(options: TabStoreOptions<T>): TabStore<T> {
  const { storageKey, channelName, isValid, fallback } = options

  const load = (): T => {
    if (typeof window === 'undefined') {
      return fallback()
    }
    try {
      return tryParse(window.localStorage.getItem(storageKey), isValid) ?? fallback()
    } catch (error) {
      console.warn('[tab-sync] Storage read failed', error)
      return fallback()
    }
  }

  const publish = (value: T): void => {
    if (typeof window === 'undefined') {
      return
    }
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(value))
    } catch (error) {
      console.warn('[tab-sync] Storage write failed', error)
    }
    if (typeof BroadcastChannel !== 'function') {
      return
    }
    try {
      const bus = new BroadcastChannel(channelName)
      Reflect.apply(bus.postMessage, bus, [value])
      bus.close()
    } catch (error) {
      console.warn('[tab-sync] Channel broadcast failed', error)
    }
  }

  const subscribe = (onValue: (value: T) => void): (() => void) => {
    if (typeof window === 'undefined') {
      return () => undefined
    }
    const handleStorage = (event: StorageEvent): void => {
      if (event.key !== storageKey) {
        return
      }
      const next = tryParse(event.newValue, isValid)
      if (next !== null) {
        onValue(next)
      }
    }
    window.addEventListener('storage', handleStorage)

    const bus = typeof BroadcastChannel === 'function' ? new BroadcastChannel(channelName) : null
    bus?.addEventListener('message', (event: MessageEvent<unknown>) => {
      if (isValid(event.data)) {
        onValue(event.data)
      }
    })

    return () => {
      window.removeEventListener('storage', handleStorage)
      bus?.close()
    }
  }

  return { load, publish, subscribe }
}
