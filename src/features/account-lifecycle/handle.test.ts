import { describe, expect, it } from 'vitest'
import { makeAccount, makeRequest } from '../../test/lifecycle-fixtures.ts'
import { accountHandle, handleLabel, terminalRequest } from './handle.ts'
import type { AccessRequest } from './types.ts'

const pending = makeAccount({ login: null, request: makeRequest({ email: 'grace@expedition.example' }) })
const fromTerminal = makeAccount({ login: 'ada.lovelace', request: terminalRequest(makeRequest()) })
/** Une valeur inconnue venue de l'API ne vaut pas la mention. */
const UNKNOWN_ORIGIN = { origin: 'fax' }
const otherOrigin: AccessRequest = { ...makeRequest(), ...UNKNOWN_ORIGIN }

describe('terminalRequest', () => {
  it('keeps the request and marks it as created from the curl terminal', () => {
    expect(terminalRequest(makeRequest())).toEqual({ ...makeRequest(), origin: 'terminal' })
  })
})

describe('accountHandle', () => {
  it('shows the login once the account is validated, the request e-mail before', () => {
    expect(accountHandle(fromTerminal)).toBe('ada.lovelace')
    expect(accountHandle(pending)).toBe('grace@expedition.example')
  })
})

describe('handleLabel', () => {
  it('flags an account created from the curl terminal, and only that one', () => {
    expect(handleLabel(fromTerminal)).toBe('ada.lovelace · créé depuis le terminal')
    expect(handleLabel(pending)).toBe('grace@expedition.example')
    expect(handleLabel(makeAccount({ login: 'noe.petit', request: otherOrigin }))).toBe('noe.petit')
  })
})
