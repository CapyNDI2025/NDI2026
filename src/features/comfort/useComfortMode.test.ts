import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { COMFORT_STORAGE_KEY, useComfortMode } from './useComfortMode.ts'

function memoryStorage(initial?: string) {
  const values = new Map<string, string>()
  if (initial !== undefined) values.set(COMFORT_STORAGE_KEY, initial)
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  }
}

const throwing = () => {
  throw new Error('Accès refusé')
}

describe('useComfortMode', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    window.localStorage.clear()
  })

  it('starts disabled and toggles', () => {
    const { result } = renderHook(() => useComfortMode(memoryStorage()))
    expect(result.current.enabled).toBe(false)
    act(() => result.current.toggle())
    expect(result.current.enabled).toBe(true)
    act(() => result.current.toggle())
    expect(result.current.enabled).toBe(false)
  })

  it('persists each change', () => {
    const storage = memoryStorage()
    const { result } = renderHook(() => useComfortMode(storage))
    act(() => result.current.toggle())
    expect(storage.values.get(COMFORT_STORAGE_KEY)).toBe('true')
    act(() => result.current.toggle())
    expect(storage.values.get(COMFORT_STORAGE_KEY)).toBe('false')
  })

  it('reads the stored value on mount', () => {
    expect(renderHook(() => useComfortMode(memoryStorage('true'))).result.current.enabled).toBe(true)
    expect(renderHook(() => useComfortMode(memoryStorage('false'))).result.current.enabled).toBe(false)
  })

  it('survives a storage that throws, without persisting', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { result } = renderHook(() => useComfortMode({ getItem: throwing, setItem: throwing }))
    expect(result.current.enabled).toBe(false)
    act(() => result.current.toggle())
    expect(result.current.enabled).toBe(true)
    expect(warn).toHaveBeenCalledTimes(2)
  })

  it('uses window.localStorage by default', () => {
    window.localStorage.setItem(COMFORT_STORAGE_KEY, 'true')
    const { result } = renderHook(() => useComfortMode())
    expect(result.current.enabled).toBe(true)
    act(() => result.current.toggle())
    expect(window.localStorage.getItem(COMFORT_STORAGE_KEY)).toBe('false')
  })

  it('works when window.localStorage itself is inaccessible', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(throwing)
    const { result } = renderHook(() => useComfortMode())
    expect(result.current.enabled).toBe(false)
    act(() => result.current.toggle())
    expect(result.current.enabled).toBe(true)
    expect(warn).toHaveBeenCalled()
  })
})
