import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HttpClientOptions, LifecycleClient } from './features/account-lifecycle/client.ts'

const { createRootMock, renderMock, createHttpClientMock } = vi.hoisted(() => {
  const render = vi.fn<() => void>()
  return {
    renderMock: render,
    createRootMock: vi.fn<() => { readonly render: () => void }>(() => ({ render })),
    createHttpClientMock: vi.fn<(options: HttpClientOptions) => LifecycleClient>(),
  }
})

vi.mock('react-dom/client', () => ({
  createRoot: createRootMock,
}))

vi.mock('./features/account-lifecycle/client.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./features/account-lifecycle/client.ts')>()),
  createHttpClient: createHttpClientMock,
}))

function mountRoot(): HTMLDivElement {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)
  return root
}

describe('main', () => {
  beforeEach(() => {
    vi.resetModules()
    document.body.replaceChildren()
    renderMock.mockClear()
    createRootMock.mockClear()
    createHttpClientMock.mockClear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('mounts the application into #root when present', async () => {
    const root = mountRoot()

    await import('./main.tsx')

    expect(createRootMock).toHaveBeenCalledWith(root)
    expect(renderMock).toHaveBeenCalledTimes(1)
  })

  it('connects the application to the same-origin HTTP API and its event stream', async () => {
    const eventSource = vi.fn<(url: string) => void>()
    vi.stubGlobal('EventSource', eventSource)
    mountRoot()

    await import('./main.tsx')

    const options = createHttpClientMock.mock.calls[0]![0]
    expect(options.baseUrl).toBe('')
    options.openEventSource('/api/lifecycle/stream')
    expect(eventSource).toHaveBeenCalledWith('/api/lifecycle/stream')
  })

  it('throws an explicit error when #root is missing', async () => {
    await expect(import('./main.tsx')).rejects.toThrow('Root element #root not found')
  })
})
