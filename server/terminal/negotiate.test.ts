// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { commandLines } from './menu.ts'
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
    expect(siteUrl({ host: 'localhost', 'x-forwarded-proto': 'https, http' })).toBe('https://localhost')
    expect(siteUrl({ host: '127.0.0.1:5173', 'x-forwarded-proto': 'https' })).toBe('https://127.0.0.1:5173')
    expect(siteUrl({ host: 'localhost', 'x-forwarded-proto': 'gopher' })).toBe('http://localhost')
  })

  it('ignores a missing or suspicious host', () => {
    expect(siteUrl({})).toBe('http://localhost:8080')
    expect(siteUrl({ host: 'evil.example/"; rm -rf' })).toBe('http://localhost:8080')
    expect(siteUrl({ host: `${'a'.repeat(39)}.org` })).toBe('http://localhost:8080')
  })
})

describe('longest accepted host', () => {
  it('keeps the public Funnel address whole and its longest command within 80 columns', () => {
    const host = 'pixelpostmortem-hq.tail2479d8.ts.net:10000'
    const site = siteUrl({ host })
    const entry = { label: 'Santé', path: '/aventurier/1234/journee', form: 'action=sante&fatigue=frais&hydratation=bonne' }

    expect(site).toBe(`https://${host}`)
    for (const line of commandLines(site, entry)) expect(4 + line.length).toBeLessThanOrEqual(80)
  })
})
