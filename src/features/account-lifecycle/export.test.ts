import { describe, expect, it } from 'vitest'
import { ADMIN, NOW, makeAccount, makeState } from '../../test/lifecycle-fixtures.ts'
import { DAY_MS } from './config.ts'
import { exportDocumentOf, exportFileName, exportFor, exportJson, isExportDocument } from './export.ts'
import type { Account, Notification } from './types.ts'

const CLOSE_AT = NOW + 10 * DAY_MS
const iso = (ms: number): string => new Date(ms).toISOString()

function notification(id: string, at: number, to: string): Notification {
  return { id, at, kind: 'request_received', accountId: 'account-1', to: [to], subject: `Sujet ${id}`, lines: ['Ligne'] }
}

function closedWith(retention: 'standard' | 'extended', closedAt: number, purgeAt: number): Account {
  return makeAccount({ status: 'closed', closure: { closeAt: CLOSE_AT, retention, reminderSentAt: null }, closedAt, purgeAt })
}

describe('exportDocumentOf', () => {
  it('versions the document and keeps request, status, history and received notifications, oldest first', () => {
    const account = makeAccount({ status: 'active', login: 'lea.martin', updatedAt: NOW + DAY_MS })
    const inbox = [notification('n-2', NOW + 1, 'account-1'), notification('n-1', NOW, 'account-1')]

    expect(exportDocumentOf(account, inbox, NOW + 2 * DAY_MS)).toEqual({
      format: 'ndi2026-export/1',
      exportedAt: iso(NOW + 2 * DAY_MS),
      account: { id: 'account-1', login: 'lea.martin', createdAt: iso(NOW), updatedAt: iso(NOW + DAY_MS) },
      status: { code: 'active', label: 'Compte actif' },
      request: account.request,
      history: [{ id: 'entry-1', at: iso(NOW), actorId: 'account-1', from: null, to: 'submitted', note: null }],
      notifications: [
        { id: 'n-1', at: iso(NOW), kind: 'request_received', subject: 'Sujet n-1', lines: ['Ligne'] },
        { id: 'n-2', at: iso(NOW + 1), kind: 'request_received', subject: 'Sujet n-2', lines: ['Ligne'] },
      ],
      closure: null,
      retention: null,
    })
  })

  it('predicts the purge of a scheduled closure from its deadline and retention policy', () => {
    const reminderSentAt = CLOSE_AT - 2 * DAY_MS
    const closure = { closeAt: CLOSE_AT, retention: 'standard', reminderSentAt } as const
    const document = exportDocumentOf(makeAccount({ status: 'closure_scheduled', closure }), [], NOW)

    expect(document.closure).toEqual({ closeAt: iso(CLOSE_AT), reminderSentAt: iso(reminderSentAt), closedAt: null })
    expect(document.retention).toEqual({
      policy: 'standard',
      label: 'Standard : 30 jours',
      days: 30,
      purgeAt: iso(CLOSE_AT + 30 * DAY_MS),
    })
  })

  it('keeps the purge date set when the account was closed', () => {
    const closedAt = CLOSE_AT + DAY_MS
    const document = exportDocumentOf(closedWith('extended', closedAt, closedAt + 365 * DAY_MS), [], NOW)

    expect(document.closure).toEqual({ closeAt: iso(CLOSE_AT), reminderSentAt: null, closedAt: iso(closedAt) })
    expect(document.retention).toEqual({
      policy: 'extended',
      label: 'Longue : 1 an',
      days: 365,
      purgeAt: iso(closedAt + 365 * DAY_MS),
    })
  })
})

describe('exportFor', () => {
  const holder = makeAccount()
  const received = notification('n-1', NOW, holder.id)
  const state = makeState({
    accounts: [holder, makeAccount({ id: 'account-2' })],
    notifications: [received, notification('n-2', NOW, ADMIN.id), notification('n-3', NOW, 'account-2')],
  })

  it('exports the data of the account holder, with the notifications addressed to them only', () => {
    expect(exportFor(state, holder.id, holder.id, NOW)).toEqual({
      ok: true,
      document: exportDocumentOf(holder, [received], NOW),
    })
  })

  it.each([
    ['an unknown user', holder.id, 'nobody', 'unknown_user'],
    ['a missing account', 'ghost', holder.id, 'not_found'],
    ['the administrator', holder.id, ADMIN.id, 'forbidden'],
    ['another member', holder.id, 'account-2', 'forbidden'],
  ])('refuses %s', (_label, accountId, userId, error) => {
    expect(exportFor(state, accountId, userId, NOW)).toEqual({ ok: false, error })
  })
})

describe('exportFileName', () => {
  it.each([
    ['the login once activated', makeAccount({ login: 'lea.martin' }), 'mes-donnees-lea.martin.json'],
    ['the account id before activation', makeAccount(), 'mes-donnees-account-1.json'],
  ])('names the file after %s', (_label, account, expected) => {
    expect(exportFileName(exportDocumentOf(account, [], NOW))).toBe(expected)
  })
})

describe('exportJson and isExportDocument', () => {
  it('writes an indented file that reads back as a document of the current format', () => {
    const document = exportDocumentOf(makeAccount(), [], NOW)
    const json = exportJson(document)

    expect(json).toMatch(/^\{\n {2}"format": "ndi2026-export\/1",\n/)
    expect(json.endsWith('}\n')).toBe(true)
    expect(isExportDocument(JSON.parse(json))).toBe(true)
  })

  it.each([null, 'ndi2026-export/1', [], {}, { format: 'ndi2026-export/2' }])('rejects %j', (value) => {
    expect(isExportDocument(value)).toBe(false)
  })
})
