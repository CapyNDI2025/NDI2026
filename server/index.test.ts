// @vitest-environment node
import { afterEach, expect, it, onTestFinished, vi } from 'vitest'

const SIGNALS = ['SIGTERM', 'SIGINT'] as const

afterEach(() => {
  vi.unstubAllEnvs()
})

it('starts the server from process.env, installs the clean shutdown and logs its URL', async () => {
  vi.stubEnv('PORT', '0')
  vi.stubEnv('HOST', '127.0.0.1')
  vi.stubEnv('DATABASE_PATH', ':memory:')
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  const before = new Set(SIGNALS.flatMap((signal) => process.listeners(signal)))

  const { server } = await import('./index.ts')
  onTestFinished(() => server.close())

  // Un écouteur par signal, retiré aussitôt : le worker de test garde son comportement par défaut.
  for (const signal of SIGNALS) {
    const added = process.listeners(signal).filter((listener) => !before.has(listener))
    for (const listener of added) process.removeListener(signal, listener)
    expect(added).toHaveLength(1)
  }
  expect(warn).toHaveBeenCalledWith(`Serveur NDI 2026 prêt sur ${server.url}`)
  await expect((await fetch(`${server.url}/healthz`)).text()).resolves.toBe('ok')
})
