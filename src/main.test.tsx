import { beforeEach, describe, expect, it, vi } from 'vitest'

const { createRootMock, renderMock } = vi.hoisted(() => {
  const render = vi.fn<() => void>()
  return {
    renderMock: render,
    createRootMock: vi.fn<() => { readonly render: () => void }>(() => ({ render })),
  }
})

vi.mock('react-dom/client', () => ({
  createRoot: createRootMock,
}))

// main.tsx ne fait que monter <App /> : sans ce bouchon, chaque import rechargeait toute l'application (5,6 s sous charge, au-delà des 5 s).
vi.mock('./App.tsx', () => ({ default: () => null }))

describe('main', () => {
  beforeEach(() => {
    vi.resetModules()
    document.body.replaceChildren()
    renderMock.mockClear()
    createRootMock.mockClear()
  })

  it('mounts the application into #root when present', async () => {
    const root = document.createElement('div')
    root.id = 'root'
    document.body.append(root)

    await import('./main.tsx')

    expect(createRootMock).toHaveBeenCalledWith(root)
    expect(renderMock).toHaveBeenCalledTimes(1)
  })

  it('throws an explicit error when #root is missing', async () => {
    await expect(import('./main.tsx')).rejects.toThrow('Root element #root not found')
  })
})
