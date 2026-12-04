import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeAudioContext } from '../../../test/fake-audio.ts'
import { makeState, NOW } from '../../../test/lifecycle-fixtures.ts'
import type { LifecycleClient, LifecycleSnapshot } from '../client.ts'
import { writeSession } from '../session.ts'
import type { Notification } from '../types.ts'
import { SOUND_KEY, useFeedbackCues } from './useFeedbackCues.ts'

const USER = 'account-1'

function pause(id: string, to: readonly string[] = [USER]): Notification {
  return { id, at: NOW, kind: 'request_paused', accountId: USER, to, subject: 's', lines: [] }
}

function snapshot(...notifications: Notification[]): LifecycleSnapshot {
  return { state: makeState({ notifications }), now: NOW }
}

function setup(first: LifecycleSnapshot = snapshot(pause('n0')), load?: LifecycleClient['load']) {
  const listeners: Array<(next: LifecycleSnapshot) => void> = []
  const unsubscribe = vi.fn<() => void>()
  const client = {
    load: load ?? vi.fn<LifecycleClient['load']>(() => Promise.resolve(first)),
    subscribe: vi.fn<LifecycleClient['subscribe']>((listener) => {
      listeners.push(listener)
      return unsubscribe
    }),
  } as unknown as LifecycleClient
  const { ctx, mock } = fakeAudioContext()
  const createContext = () => ctx
  const emit = (next: LifecycleSnapshot) => act(() => listeners.forEach((listener) => listener(next)))
  return { client, ctx: mock, createContext, emit, unsubscribe }
}

describe('useFeedbackCues', () => {
  afterEach(() => {
    sessionStorage.clear()
    vi.unstubAllGlobals()
  })

  it('is off by default and remembers the choice in the tab storage', () => {
    const { createContext } = setup()
    const { result } = renderHook(() => useFeedbackCues({ client: null, storage: sessionStorage, createContext }))
    expect(result.current.enabled).toBe(false)

    act(() => result.current.toggle())
    expect(result.current.enabled).toBe(true)
    expect(sessionStorage.getItem(SOUND_KEY)).toBe('true')

    const again = renderHook(() => useFeedbackCues({ client: null, storage: sessionStorage, createContext }))
    expect(again.result.current.enabled).toBe(true)
    act(() => again.result.current.toggle())
    expect(again.result.current.enabled).toBe(false)
  })

  it('survives a storage that throws', () => {
    const storage = { getItem: () => { throw new Error('bloqué') }, setItem: () => { throw new Error('bloqué') } }
    const { result } = renderHook(() => useFeedbackCues({ client: null, storage }))
    expect(result.current.enabled).toBe(false)
    act(() => result.current.toggle())
    expect(result.current.enabled).toBe(true)
  })

  it('plays only for a new notification of the signed-in user, never on the first load', async () => {
    writeSession(sessionStorage, { userId: USER })
    sessionStorage.setItem(SOUND_KEY, 'true')
    const { client, ctx, createContext, emit } = setup()
    renderHook(() => useFeedbackCues({ client, storage: sessionStorage, createContext }))
    await act(() => Promise.resolve())
    expect(ctx.createOscillator).not.toHaveBeenCalled()

    await emit(snapshot(pause('n0')))
    await emit(snapshot(pause('n0'), pause('n1', ['someone-else'])))
    expect(ctx.createOscillator).not.toHaveBeenCalled()

    await emit(snapshot(pause('n0'), pause('n1', ['someone-else']), pause('n2')))
    expect(ctx.createOscillator).toHaveBeenCalledTimes(2)
  })

  it('stays silent while disabled but still learns the seen ids', async () => {
    writeSession(sessionStorage, { userId: USER })
    const { client, ctx, createContext, emit } = setup()
    const { result } = renderHook(() => useFeedbackCues({ client, storage: sessionStorage, createContext }))
    await act(() => Promise.resolve())

    await emit(snapshot(pause('n0'), pause('n1')))
    expect(ctx.createOscillator).not.toHaveBeenCalled()

    act(() => result.current.toggle())
    await emit(snapshot(pause('n0'), pause('n1')))
    expect(ctx.createOscillator).not.toHaveBeenCalled()
  })

  it('vibrates unless the user asks for reduced motion', async () => {
    writeSession(sessionStorage, { userId: USER })
    sessionStorage.setItem(SOUND_KEY, 'true')
    const vibrate = vi.fn<(pattern: number[]) => boolean>(() => true)
    vi.stubGlobal('navigator', { vibrate })
    vi.stubGlobal('matchMedia', vi.fn<() => { matches: boolean }>(() => ({ matches: false })))
    const { client, createContext, emit } = setup()
    renderHook(() => useFeedbackCues({ client, storage: sessionStorage, createContext }))
    await act(() => Promise.resolve())

    await emit(snapshot(pause('n0'), pause('n1')))
    expect(vibrate).toHaveBeenCalledWith([60, 60, 60])

    vibrate.mockClear()
    vi.stubGlobal('matchMedia', vi.fn<() => { matches: boolean }>(() => ({ matches: true })))
    await emit(snapshot(pause('n0'), pause('n1'), pause('n2')))
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('plays nothing for a visitor', async () => {
    sessionStorage.setItem(SOUND_KEY, 'true')
    const { client, ctx, createContext, emit } = setup()
    renderHook(() => useFeedbackCues({ client, storage: sessionStorage, createContext }))
    await act(() => Promise.resolve())
    await emit(snapshot(pause('n0'), pause('n1')))
    expect(ctx.createOscillator).not.toHaveBeenCalled()
  })

  it('keeps the page alive when the real-time stream cannot open', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { client, createContext } = setup()
    vi.mocked(client.subscribe).mockImplementation(() => {
      throw new Error('flux coupé')
    })
    const { unmount } = renderHook(() => useFeedbackCues({ client, storage: sessionStorage, createContext }))
    expect(warn).toHaveBeenCalledOnce()
    expect(() => unmount()).not.toThrow()
  })

  it('unlocks the audio context from the toggle gesture', () => {
    const { ctx, createContext } = setup()
    ctx.state = 'suspended'
    ctx.resume.mockResolvedValue(undefined)
    const { result } = renderHook(() => useFeedbackCues({ client: null, storage: sessionStorage, createContext }))
    act(() => result.current.toggle())
    expect(ctx.resume).toHaveBeenCalledOnce()
  })

  it('ignores snapshots after unmount and unsubscribes; a failed load changes nothing', async () => {
    writeSession(sessionStorage, { userId: USER })
    sessionStorage.setItem(SOUND_KEY, 'true')
    const { client, ctx, createContext, emit, unsubscribe } = setup(undefined, () => Promise.reject(new Error('hors ligne')))
    const { unmount } = renderHook(() => useFeedbackCues({ client, storage: sessionStorage, createContext }))
    await act(() => Promise.resolve())
    await emit(snapshot(pause('n0')))

    unmount()
    await emit(snapshot(pause('n0'), pause('n1')))
    expect(unsubscribe).toHaveBeenCalledOnce()
    expect(ctx.createOscillator).not.toHaveBeenCalled()
  })

  it('ignores a load that settles after unmount', async () => {
    const settle: Array<(value: LifecycleSnapshot) => void> = []
    const { client, createContext, ctx } = setup(undefined, () => new Promise((resolve) => settle.push(resolve)))
    writeSession(sessionStorage, { userId: USER })
    sessionStorage.setItem(SOUND_KEY, 'true')
    const { unmount } = renderHook(() => useFeedbackCues({ client, storage: sessionStorage, createContext }))
    unmount()
    await act(async () => settle.forEach((resolve) => resolve(snapshot(pause('n0')))))
    expect(ctx.createOscillator).not.toHaveBeenCalled()
  })
})
