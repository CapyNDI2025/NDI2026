// @vitest-environment node
import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { installShutdown } from './shutdown.ts'

/** Faux processus : émetteur de signaux dont la sortie est espionnée (le worker de test n'est jamais tué). */
function harness(close: () => Promise<void>) {
  const target = Object.assign(new EventEmitter(), { exit: vi.fn<(code: number) => void>() })
  const closeSpy = vi.fn<() => Promise<void>>(close)
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  installShutdown(target, closeSpy)
  return { target, close: closeSpy, warn }
}

describe('installShutdown', () => {
  it.each(['SIGTERM', 'SIGINT'])('%s : ferme le serveur puis quitte avec le code 0', async (signal) => {
    const { target, close, warn } = harness(() => Promise.resolve())
    expect(close).not.toHaveBeenCalled()

    target.emit(signal)

    await vi.waitFor(() => expect(target.exit).toHaveBeenCalledExactlyOnceWith(0))
    expect(close).toHaveBeenCalledOnce()
    expect(warn).toHaveBeenCalledWith(`[server] ${signal} reçu, arrêt propre en cours`)
  })

  it('ne lance la fermeture qu’une fois, même si les signaux se répètent', async () => {
    const { target, close } = harness(() => Promise.resolve())

    target.emit('SIGTERM')
    target.emit('SIGINT')
    target.emit('SIGTERM')

    await vi.waitFor(() => expect(target.exit).toHaveBeenCalledExactlyOnceWith(0))
    expect(close).toHaveBeenCalledOnce()
  })

  it('journalise un échec de fermeture et quitte avec le code 1', async () => {
    const failure = new Error('base verrouillée')
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { target } = harness(() => Promise.reject(failure))

    target.emit('SIGTERM')

    await vi.waitFor(() => expect(target.exit).toHaveBeenCalledExactlyOnceWith(1))
    expect(logged).toHaveBeenCalledWith('[server] échec de l’arrêt propre', failure)
  })
})
