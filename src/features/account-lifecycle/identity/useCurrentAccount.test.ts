import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { fakeStorage } from '../../../test/fake-storage.ts'
import { ADMIN, makeAccount, makeState, NOW } from '../../../test/lifecycle-fixtures.ts'
import { ClientError } from '../client.ts'
import type { LifecycleClient, LifecycleSnapshot } from '../client.ts'
import { SESSION_KEY } from '../config.ts'
import { connectBrowserClient } from '../create-client.ts'
import { writeSession } from '../session.ts'
import type { LifecycleState } from '../types.ts'
import type { Connection } from '../useConnection.ts'
import { useCurrentAccount } from './useCurrentAccount.ts'

vi.mock('../create-client.ts', () => ({ connectBrowserClient: vi.fn<() => Promise<LifecycleClient>>() }))

const LEA = makeAccount({ id: 'demo-member', status: 'active' })
const STATE = makeState({ accounts: [LEA] })

/** Client qui charge `state` puis pousse les états passés à `push`, comme le flux temps réel. */
function liveClient(load: () => Promise<LifecycleSnapshot> = () => Promise.resolve({ state: STATE, now: NOW })) {
  const listeners = new Set<(snapshot: LifecycleSnapshot) => void>()
  const client: Pick<LifecycleClient, 'load' | 'subscribe'> = {
    load,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  const push = (state: LifecycleState) => listeners.forEach((listener) => listener({ state, now: NOW }))
  return { client: client as LifecycleClient, push }
}

const signedIn = (userId: string) => fakeStorage({ [SESSION_KEY]: JSON.stringify({ userId }) })

describe('useCurrentAccount', () => {
  it('is signed out without connecting when the tab has no session', () => {
    const connect = vi.fn<() => Promise<LifecycleClient>>()
    const { result } = renderHook(() => useCurrentAccount({ connect, storage: fakeStorage() }))

    expect(result.current).toEqual({ account: null, loading: false })
    expect(connect).not.toHaveBeenCalled()
  })

  it('connects once for a stored session, then follows the decisions of the HQ live', async () => {
    const { client, push } = liveClient()
    const connect = vi.fn<() => Promise<LifecycleClient>>(() => Promise.resolve(client))
    const { result } = renderHook(() => useCurrentAccount({ connect, storage: signedIn(LEA.id) }))

    expect(result.current).toEqual({ account: null, loading: true })
    await waitFor(() => expect(result.current).toEqual({ account: LEA, loading: false }))
    const paused = { ...LEA, status: 'paused' as const }
    act(() => push(makeState({ accounts: [paused] })))
    expect(result.current.account).toEqual(paused)
    expect(connect).toHaveBeenCalledOnce()
  })

  it('follows a sign-in and a sign-out made in the same tab, reusing the page connection', async () => {
    const storage = fakeStorage()
    const connect = vi.fn<() => Promise<LifecycleClient>>()
    const { result } = renderHook(() => useCurrentAccount({ connection: liveClient().client, connect, storage }))

    act(() => writeSession(storage, { userId: ADMIN.id }))
    await waitFor(() => expect(result.current.account).toEqual(ADMIN))
    act(() => writeSession(storage, null))
    expect(result.current).toEqual({ account: null, loading: false })
    expect(connect).not.toHaveBeenCalled()
  })

  it.each<[string, Connection]>([
    ['still connecting', null],
    ['unreachable', 'failed'],
  ])('reports the loading state while the page connection is %s', (_state, connection) => {
    const { result } = renderHook(() => useCurrentAccount({ connection, storage: signedIn(LEA.id) }))

    expect(result.current).toEqual({ account: null, loading: connection === null })
  })

  it('stops loading when the state cannot be loaded', async () => {
    const { client } = liveClient(() => Promise.reject(new ClientError(0, 'network_error')))
    const { result } = renderHook(() => useCurrentAccount({ connection: client, storage: signedIn(LEA.id) }))

    await waitFor(() => expect(result.current).toEqual({ account: null, loading: false }))
  })

  it('shares one browser client between every reader of the tab session by default', async () => {
    vi.mocked(connectBrowserClient).mockResolvedValue(liveClient().client)
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ userId: LEA.id }))
    const { result } = renderHook(() => [useCurrentAccount(), useCurrentAccount()])

    await waitFor(() => expect(result.current).toEqual([{ account: LEA, loading: false }, { account: LEA, loading: false }]))
    expect(connectBrowserClient).toHaveBeenCalledOnce()
    sessionStorage.clear()
  })
})
