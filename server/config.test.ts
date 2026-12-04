// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TICK_INTERVAL_MS } from '../src/features/account-lifecycle/config.ts'
import { readConfig } from './config.ts'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('readConfig', () => {
  it('returns the documented defaults when no variable is set', () => {
    expect(readConfig({})).toEqual({
      port: 8080,
      host: '0.0.0.0',
      databasePath: 'data/ndi2026.sqlite',
      distDir: 'dist',
      tickIntervalMs: TICK_INTERVAL_MS,
      revision: 'dev',
      trustProxy: false,
    })
  })

  it('ignores process.env: only the given environment is read', () => {
    vi.stubEnv('PORT', '9999')
    vi.stubEnv('HOST', 'example.invalid')

    expect(readConfig({}).port).toBe(8080)
    expect(readConfig({}).host).toBe('0.0.0.0')
  })

  it('uses the values provided by the environment', () => {
    expect(
      readConfig({
        PORT: '3000',
        HOST: '127.0.0.1',
        DATABASE_PATH: '/var/lib/ndi/app.sqlite',
        DIST_DIR: 'build',
        TICK_INTERVAL_MS: '1000',
        APP_REVISION: 'abc1234',
        TRUST_PROXY: '1',
      }),
    ).toEqual({
      port: 3000,
      host: '127.0.0.1',
      databasePath: '/var/lib/ndi/app.sqlite',
      distDir: 'build',
      tickIntervalMs: 1000,
      revision: 'abc1234',
      trustProxy: true,
    })
  })

  it('accepts the port bounds 0 (ephemeral port, chosen by the system) and 65535', () => {
    expect(readConfig({ PORT: '0' }).port).toBe(0)
    expect(readConfig({ PORT: '65535' }).port).toBe(65535)
  })

  it('trims surrounding whitespace from text values', () => {
    expect(readConfig({ HOST: '  127.0.0.1 ', DIST_DIR: ' build ', APP_REVISION: ' abc ' })).toMatchObject({
      host: '127.0.0.1',
      distDir: 'build',
      revision: 'abc',
    })
  })

  it.each([
    ['PORT', '65536'],
    ['PORT', '-1'],
    ['PORT', '80.5'],
    ['PORT', '1e3'],
    ['PORT', '+80'],
    ['PORT', 'abc'],
    ['PORT', ''],
    ['PORT', '99999999999999999999999999'],
    ['TICK_INTERVAL_MS', '999'],
    ['TICK_INTERVAL_MS', '0'],
    ['TICK_INTERVAL_MS', '1500.5'],
    ['TICK_INTERVAL_MS', 'soon'],
    ['TICK_INTERVAL_MS', '2147483648'],
  ])('rejects %s=%j and names the variable in the error', (name, value) => {
    expect(() => readConfig({ [name]: value })).toThrow(
      new RegExp(`^Invalid configuration: ${name} must be an integer from `),
    )
  })

  it('reports the offending value in the error message', () => {
    expect(() => readConfig({ PORT: 'abc' })).toThrow(
      'Invalid configuration: PORT must be an integer from 0 to 65535 (received "abc")',
    )
  })

  it.each(['HOST', 'DATABASE_PATH', 'DIST_DIR'])('rejects a blank %s', (name) => {
    expect(() => readConfig({ [name]: '   ' })).toThrow(
      `Invalid configuration: ${name} must be a non-empty value (received "   ")`,
    )
  })

  it('rejects an empty DATABASE_PATH', () => {
    expect(() => readConfig({ DATABASE_PATH: '' })).toThrow(/DATABASE_PATH must be a non-empty value/)
  })

  it.each([
    [undefined, false],
    ['1', true],
    ['true', true],
  ])('reads TRUST_PROXY=%j as %j', (value, expected) => {
    expect(readConfig({ TRUST_PROXY: value }).trustProxy).toBe(expected)
  })

  it.each(['0', 'false', 'yes', 'TRUE', '', ' 1'])('rejects TRUST_PROXY=%j', (value) => {
    expect(() => readConfig({ TRUST_PROXY: value })).toThrow(
      `Invalid configuration: TRUST_PROXY must be 1 or true when set (received "${value}")`,
    )
  })
})
