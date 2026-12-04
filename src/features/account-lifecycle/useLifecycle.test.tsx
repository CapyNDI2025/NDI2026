import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeState, NOW } from '../../test/lifecycle-fixtures.ts'
import { deferred } from '../../test/lifecycle-actions.ts'
import { ClientError } from './client.ts'
import type { LifecycleClient, LifecycleSnapshot } from './client.ts'
import { errorMessage, useLifecycle } from './useLifecycle.ts'

const snapshot = (now = NOW): LifecycleSnapshot => ({ state: makeState(), now })

function fakeClient(load: () => Promise<LifecycleSnapshot>) {
  const listeners: Array<(value: LifecycleSnapshot) => void> = []
  const unsubscribe = vi.fn<() => void>()
  const client: Pick<LifecycleClient, 'load' | 'subscribe'> = {
    load,
    subscribe: (next) => {
      listeners.push(next)
      return unsubscribe
    },
  }
  return { client: client as LifecycleClient, unsubscribe, emit: (value: LifecycleSnapshot) => listeners.forEach((listener) => listener(value)) }
}

describe('useLifecycle', () => {
  it('stays idle without a client', () => {
    const { result } = renderHook(() => useLifecycle(null))

    expect(result.current.snapshot).toBeNull()
    expect(result.current.error).toBeNull()
  })

  it('loads the snapshot on mount then applies pushed snapshots', async () => {
    const { client, emit } = fakeClient(() => Promise.resolve(snapshot()))
    const { result } = renderHook(() => useLifecycle(client))

    expect(result.current.snapshot).toBeNull()
    await waitFor(() => expect(result.current.snapshot).toEqual(snapshot()))

    act(() => emit(snapshot(NOW + 1000)))
    expect(result.current.snapshot?.now).toBe(NOW + 1000)
  })

  it('reports a French error when loading fails', async () => {
    const { client } = fakeClient(() => Promise.reject(new ClientError(403, 'forbidden')))
    const { result } = renderHook(() => useLifecycle(client))

    await waitFor(() => expect(result.current.error).toBe("Vous n'avez pas le droit d'effectuer cette action."))
    act(() => result.current.clearError())
    expect(result.current.error).toBeNull()
  })

  it('clears the load error once a snapshot arrives', async () => {
    const { client, emit } = fakeClient(() => Promise.reject(new ClientError(0, 'network_error')))
    const { result } = renderHook(() => useLifecycle(client))
    await waitFor(() => expect(result.current.error).not.toBeNull())

    act(() => emit(snapshot()))
    expect(result.current.snapshot).toEqual(snapshot())
    expect(result.current.error).toBeNull()
  })

  it.each([
    ['clears', 'a network failure', new ClientError(0, 'network_error'), null],
    ['keeps', 'a business refusal', new ClientError(409, 'invalid_transition'), "Cette action n'est pas possible dans l'état actuel du dossier."],
    ['keeps', 'an unexpected failure', new Error('boom'), 'Une erreur inattendue est survenue. Réessayez dans un instant.'],
  ])('%s an action error caused by %s once a snapshot arrives', async (_verb, _cause, failure, expected) => {
    const { client, emit } = fakeClient(() => Promise.resolve(snapshot()))
    const { result } = renderHook(() => useLifecycle(client))
    await act(async () => {
      await result.current.perform(() => Promise.reject(failure))
    })
    expect(result.current.error).toBe(errorMessage(failure))

    act(() => emit(snapshot(NOW + 1000)))
    expect(result.current.snapshot?.now).toBe(NOW + 1000)
    expect(result.current.error).toBe(expected)
  })

  it('unsubscribes on unmount and ignores late responses', async () => {
    const pending = deferred<LifecycleSnapshot>()
    const { client, unsubscribe, emit } = fakeClient(() => pending.promise)
    const { result, unmount } = renderHook(() => useLifecycle(client))

    unmount()
    expect(unsubscribe).toHaveBeenCalledOnce()
    await act(async () => {
      pending.resolve(snapshot())
      emit(snapshot())
      await Promise.resolve()
    })
    expect(result.current.snapshot).toBeNull()
  })

  it('ignores a load failure arriving after unmount', async () => {
    const pending = deferred<LifecycleSnapshot>()
    const { client } = fakeClient(() => pending.promise)
    const { result, unmount } = renderHook(() => useLifecycle(client))

    unmount()
    await act(async () => {
      pending.reject(new Error('boom'))
      await Promise.resolve()
    })
    expect(result.current.error).toBeNull()
  })

  it('perform toggles busy and returns true on success', async () => {
    const { client } = fakeClient(() => Promise.resolve(snapshot()))
    const { result } = renderHook(() => useLifecycle(client))
    const action = deferred<void>()

    let outcome: Promise<boolean> = Promise.resolve(false)
    act(() => {
      outcome = result.current.perform(() => action.promise)
    })
    expect(result.current.busy).toBe(true)

    await act(async () => {
      action.resolve()
      await expect(outcome).resolves.toBe(true)
    })
    expect(result.current.busy).toBe(false)
    expect(result.current.error).toBeNull()
  })

  it('perform never throws: it returns false and sets the error, cleared by the next success', async () => {
    const { client } = fakeClient(() => Promise.resolve(snapshot()))
    const { result } = renderHook(() => useLifecycle(client))

    let ok = true
    await act(async () => {
      ok = await result.current.perform(() => Promise.reject(new ClientError(400, 'closure_too_soon')))
    })
    expect(ok).toBe(false)
    expect(result.current.busy).toBe(false)
    expect(result.current.error).toBe('La fermeture doit être programmée au moins 3 jours à l’avance.')

    await act(async () => {
      ok = await result.current.perform(() => Promise.resolve())
    })
    expect(ok).toBe(true)
    expect(result.current.error).toBeNull()
  })
})

describe('errorMessage', () => {
  it.each([
    'forbidden',
    'not_found',
    'invalid_transition',
    'missing_reason',
    'closure_too_soon',
    'invalid_request',
    'unknown_user',
    'rate_limited',
    'http_error',
    'invalid_response',
    'network_error',
  ])('maps the %s code to a dedicated message', (code) => {
    const message = errorMessage(new ClientError(400, code))
    expect(message).not.toBe(errorMessage(new Error('autre')))
    expect(message.length).toBeGreaterThan(10)
  })

  it('falls back to a generic message for unknown codes and foreign errors', () => {
    const generic = 'Une erreur inattendue est survenue. Réessayez dans un instant.'
    expect(errorMessage(new ClientError(500, 'toString'))).toBe(generic)
    expect(errorMessage(new ClientError(500, 'mystery'))).toBe(generic)
    expect(errorMessage('boom')).toBe(generic)
  })
})
