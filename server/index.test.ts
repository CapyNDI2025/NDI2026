// @vitest-environment node
import { afterEach, expect, it, onTestFinished, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
})

it('starts the server from process.env and logs its URL', async () => {
  vi.stubEnv('PORT', '0')
  vi.stubEnv('HOST', '127.0.0.1')
  vi.stubEnv('DATABASE_PATH', ':memory:')
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

  const { server } = await import('./index.ts')
  onTestFinished(() => server.close())

  expect(warn).toHaveBeenCalledWith(`Serveur NDI 2026 prêt sur ${server.url}`)
  await expect((await fetch(`${server.url}/healthz`)).text()).resolves.toBe('ok')
})
