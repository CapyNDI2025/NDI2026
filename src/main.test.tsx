import type { ReactElement, ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LifecycleClient } from './features/account-lifecycle/client.ts'
import { CHANNEL_NAME } from './features/account-lifecycle/config.ts'
import type { MessageChannelLike } from './features/account-lifecycle/store.ts'

const { createRootMock, renderMock } = vi.hoisted(() => {
  const render = vi.fn<(node: ReactNode) => void>()
  return {
    renderMock: render,
    createRootMock: vi.fn<() => { readonly render: (node: ReactNode) => void }>(() => ({ render })),
  }
})

vi.mock('react-dom/client', () => ({
  createRoot: createRootMock,
}))

/** Remplace un constructeur du navigateur (`new X(url)`) par un espion qui renvoie un port inerte. */
function stubConstructor(name: 'EventSource' | 'BroadcastChannel') {
  const port: MessageChannelLike = {
    postMessage: vi.fn<(message: unknown) => void>(),
    addEventListener: vi.fn<() => void>(),
    close: vi.fn<() => void>(),
  }
  const constructor = vi.fn<(url: string) => MessageChannelLike>(function construct() {
    return port
  })
  vi.stubGlobal(name, constructor)
  return constructor
}

type RenderedTree = ReactElement<{ readonly children: ReactElement<{ readonly client: LifecycleClient }> }>

/** Démarre l'application avec un `fetch` du navigateur simulé et renvoie le client remis à `App`. */
async function start(health: () => Promise<Response>): Promise<LifecycleClient> {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(health))
  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)

  await import('./main.tsx')

  expect(createRootMock).toHaveBeenCalledWith(root)
  expect(renderMock).toHaveBeenCalledOnce()
  return (renderMock.mock.calls[0]![0] as RenderedTree).props.children.props.client
}

describe('main', () => {
  beforeEach(() => {
    vi.resetModules()
    document.body.replaceChildren()
    renderMock.mockClear()
    createRootMock.mockClear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('mounts the application on the server API and its event stream when the backend answers', async () => {
    const eventSource = stubConstructor('EventSource')

    const client = await start(() => Promise.resolve(Response.json({ status: 'ok' })))

    client.subscribe(() => undefined)
    expect(eventSource).toHaveBeenCalledWith(`${window.location.origin}/api/lifecycle/stream`)
  })

  it('mounts the application on the in-browser demo, shared between tabs, without backend', async () => {
    const openChannel = stubConstructor('BroadcastChannel')

    const client = await start(() => Promise.reject(new TypeError('Failed to fetch')))

    const { state } = await client.load()
    expect(state.staff.map((member) => member.displayName)).toContain('Camille Durand')
    expect(openChannel).toHaveBeenCalledWith(CHANNEL_NAME)
  })

  it('throws an explicit error when #root is missing', async () => {
    await expect(import('./main.tsx')).rejects.toThrow('Root element #root not found')
  })
})
