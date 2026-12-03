// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { siteUrl, wantsTerminal } from './negotiate.ts'

describe('wantsTerminal', () => {
  it.each([
    [{ 'user-agent': 'curl/8.5.0', accept: '*/*' }, true],
    [{ 'user-agent': 'Wget/1.21' }, true],
    [{ accept: 'text/plain' }, true],
    [{ 'user-agent': 'curl/8.5.0', accept: 'text/html' }, false],
    [{ 'user-agent': 'Mozilla/5.0', accept: 'text/html,application/xhtml+xml' }, false],
    [{ 'user-agent': 'Mozilla/5.0', accept: '*/*' }, false],
    [{}, false],
  ])('%o → %s', (headers, expected) => {
    expect(wantsTerminal(headers)).toBe(expected)
  })
})

describe('siteUrl', () => {
  it('uses plain http for a local host and https elsewhere', () => {
    expect(siteUrl({ host: 'localhost:8080' })).toBe('http://localhost:8080')
    expect(siteUrl({ host: 'Namib.Example.org' })).toBe('https://namib.example.org')
  })

  it('trusts the protocol announced by the reverse proxy', () => {
    expect(siteUrl({ host: 'namib.example.org', 'x-forwarded-proto': 'http, https' })).toBe('http://namib.example.org')
    expect(siteUrl({ host: '127.0.0.1:5173', 'x-forwarded-proto': 'https' })).toBe('https://127.0.0.1:5173')
    expect(siteUrl({ host: 'localhost', 'x-forwarded-proto': 'gopher' })).toBe('http://localhost')
  })

  it('ignores a missing or suspicious host', () => {
    expect(siteUrl({})).toBe('http://localhost:8080')
    expect(siteUrl({ host: 'evil.example/"; rm -rf' })).toBe('http://localhost:8080')
    expect(siteUrl({ host: `${'a'.repeat(61)}.org` })).toBe('http://localhost:8080')
  })
})
