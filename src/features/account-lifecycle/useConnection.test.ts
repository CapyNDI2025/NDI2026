import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { LifecycleClient } from './client.ts'
import { useConnection } from './useConnection.ts'

const client = {} as LifecycleClient

describe('useConnection', () => {
  it('waits until enabled, then connects once', async () => {
    const connect = vi.fn<() => Promise<LifecycleClient>>(() => Promise.resolve(client))
    const { result, rerender } = renderHook(({ enabled }) => useConnection(connect, enabled), {
      initialProps: { enabled: false },
    })

    expect(connect).not.toHaveBeenCalled()
    rerender({ enabled: true })
    await waitFor(() => expect(result.current).toBe(client))
    rerender({ enabled: true })
    expect(connect).toHaveBeenCalledOnce()
  })

  it('reports a failed connection', async () => {
    const { result } = renderHook(() => useConnection(() => Promise.reject(new Error('QG injoignable'))))

    expect(result.current).toBeNull()
    await waitFor(() => expect(result.current).toBe('failed'))
  })
})
