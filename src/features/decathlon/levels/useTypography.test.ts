import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_TYPOGRAPHY,
  parseTypography,
  serializeTypography,
  TYPOGRAPHY_STORAGE_KEY,
  typographyStyle,
  useTypography,
} from './useTypography.ts'

function fakeStore(saved: string | null = null) {
  const writes: string[] = []
  return {
    writes,
    getItem: vi.fn<() => string | null>(() => saved),
    setItem: vi.fn<(key: string, value: string) => void>((_key, value) => {
      writes.push(value)
    }),
  }
}

const refuse = (): never => {
  throw new Error('stockage refusé')
}

describe('typography settings', () => {
  it.each([
    ['2:1', { step: 2, airy: true }],
    ['1:0', { step: 1, airy: false }],
    ['9:1', DEFAULT_TYPOGRAPHY],
    [null, DEFAULT_TYPOGRAPHY],
  ])('parses %s', (raw, expected) => {
    expect(parseTypography(raw)).toEqual(expected)
  })

  it('round-trips through the stored format', () => {
    expect(serializeTypography({ step: 2, airy: true })).toBe('2:1')
    expect(serializeTypography({ step: 0, airy: false })).toBe('0:0')
  })

  it('imposes a line height only when the airy spacing is chosen', () => {
    expect(typographyStyle({ step: 1, airy: false })).toEqual({ zoom: 1.15 })
    expect(typographyStyle({ step: 2, airy: true })).toEqual({ zoom: 1.3, lineHeight: 2 })
  })
})

describe('useTypography', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    window.localStorage.clear()
  })

  it('restores the saved setting, clamps at both ends and saves each change', () => {
    const store = fakeStore('1:0')
    const { result } = renderHook(() => useTypography(store))
    expect(result.current.percent).toBe(115)

    act(() => result.current.increase())
    act(() => result.current.increase())
    expect(result.current.settings.step).toBe(2)

    act(() => result.current.decrease())
    act(() => result.current.decrease())
    act(() => result.current.decrease())
    expect(result.current.settings.step).toBe(0)

    act(() => result.current.toggleAiry())
    expect(result.current.style).toEqual({ zoom: 1, lineHeight: 2 })
    expect(store.writes).toEqual(['2:0', '2:0', '1:0', '0:0', '0:0', '0:1'])
  })

  it('uses window.localStorage when no store is given', () => {
    window.localStorage.setItem(TYPOGRAPHY_STORAGE_KEY, '2:0')
    const { result } = renderHook(() => useTypography())
    expect(result.current.percent).toBe(130)
    act(() => result.current.toggleAiry())
    expect(window.localStorage.getItem(TYPOGRAPHY_STORAGE_KEY)).toBe('2:1')
  })

  it('falls back to the default and keeps working when storage throws', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { result } = renderHook(() => useTypography({ getItem: refuse, setItem: refuse }))
    expect(result.current.settings).toEqual(DEFAULT_TYPOGRAPHY)
    act(() => result.current.increase())
    expect(result.current.percent).toBe(115)
    expect(warn).toHaveBeenCalledTimes(2)
  })
})
