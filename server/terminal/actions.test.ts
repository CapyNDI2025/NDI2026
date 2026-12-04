// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Account, AccountStatus } from '../../src/features/account-lifecycle/types.ts'
import { demoState, TEST_NOW } from '../testing/terminal.ts'
import { adminId, decisionEntries, eventFromForm, requestFromForm } from './actions.ts'

const form = (fields: Record<string, string>) => new URLSearchParams(fields)

function withStatus(status: AccountStatus): Account {
  const [account] = demoState().accounts
  return { ...account!, status }
}

describe('eventFromForm', () => {
  it.each([
    ['examiner', { type: 'start_review' }],
    ['valider', { type: 'approve' }],
    ['reprendre', { type: 'resume' }],
  ])('maps action=%s', (action, event) => {
    expect(eventFromForm(form({ action }))).toEqual(event)
  })

  it('carries a cleaned reason for a pause or a refusal', () => {
    expect(eventFromForm(form({ action: 'pause', motif: ' Balise\u001b[2J en rupture ' }))).toEqual({
      type: 'pause',
      reason: 'Balise[2J en rupture',
    })
    expect(eventFromForm(form({ action: 'refuser' }))).toEqual({ type: 'reject', reason: '' })
  })

  it.each<Record<string, string>>([{}, { action: 'supprimer' }, { action: 'constructor' }])('rejects %o', (fields) => {
    expect(eventFromForm(form(fields))).toBeNull()
  })
})

describe('decisionEntries', () => {
  it('offers the HQ decisions the status allows, ready to copy', () => {
    const [first, ...others] = decisionEntries(demoState(), withStatus('submitted'), 3)
    expect(first).toEqual({ label: 'Décision du QG : examiner', path: '/aventurier/3', form: 'action=examiner' })
    expect(others.map((entry) => entry.form)).toEqual([
      'action=valider',
      'action=pause&motif=Votre motif',
      'action=refuser&motif=Votre motif',
    ])
    expect(decisionEntries(demoState(), withStatus('in_review'), 2).map((entry) => entry.form)).toEqual([
      'action=valider',
      'action=pause&motif=Votre motif',
      'action=refuser&motif=Votre motif',
    ])
    expect(decisionEntries(demoState(), withStatus('paused'), 2).map((entry) => entry.form)).toEqual([
      'action=reprendre',
      'action=refuser&motif=Votre motif',
    ])
  })

  it('offers nothing on an active account or without an administrator', () => {
    expect(decisionEntries(demoState(), withStatus('active'), 1)).toEqual([])
    const noAdmin = { ...demoState(), staff: demoState().staff.filter((member) => member.role !== 'admin') }
    expect(adminId(noAdmin)).toBeNull()
    expect(decisionEntries(noAdmin, withStatus('submitted'), 3)).toEqual([])
  })
})

describe('requestFromForm', () => {
  it('builds a valid request for a 7-day mission starting today', () => {
    const parsed = requestFromForm(form({ nom: '  Ada Lovelace ', role: 'science' }), TEST_NOW)

    expect(parsed).toEqual({
      request: {
        fullName: 'Ada Lovelace',
        email: 'ada.lovelace@expedition.example',
        expeditionRole: 'scientist',
        missionStart: '2026-12-03',
        missionEnd: '2026-12-10',
        equipment: ['satellite-phone', 'gps-beacon'],
        motivation: 'Candidature transmise depuis le terminal du QG.',
      },
    })
  })

  it('defaults to the explorer role, keeps a custom motivation and sanitises the name', () => {
    const parsed = requestFromForm(form({ nom: `Ada\u0007 ${'x'.repeat(60)}`, motivation: 'Cartographier les dunes.' }), TEST_NOW)

    expect(parsed).toMatchObject({ request: { expeditionRole: 'explorer', motivation: 'Cartographier les dunes.' } })
    expect('request' in parsed && parsed.request.fullName).toBe(`Ada ${'x'.repeat(35)}…`)
  })

  it('reports every validation error in French', () => {
    const parsed = requestFromForm(form({ role: 'pirate', motivation: 'court' }), TEST_NOW)

    expect(parsed).toEqual({
      errors: [
        'Indiquez votre nom (2 caractères minimum).',
        'Choisissez votre rôle dans l’expédition.',
        'La motivation doit faire entre 10 et 500 caractères.',
      ],
    })
  })

  it.each([
    ['3', '2026-12-06'],
    ['30', '2027-01-02'],
    ['09', '2026-12-12'],
  ])('accepts jours=%s, a mission that starts today', (jours, missionEnd) => {
    expect(requestFromForm(form({ nom: 'Ada Lovelace', jours }), TEST_NOW)).toMatchObject({ request: { missionStart: '2026-12-03', missionEnd } })
  })

  it.each(['2', '31', '0', '100', '-5', '7.5', 'sept', ''])('refuses jours=%s', (jours) => {
    expect(requestFromForm(form({ nom: 'Ada Lovelace', jours }), TEST_NOW)).toEqual({ errors: ['Durée invalide : jours=3 à 30 (7 par défaut).'] })
  })

  it('drops wide characters and their joiners from the name, and collapses the spaces', () => {
    const parsed = requestFromForm(form({ nom: 'Ada 👩\u200D🚀 漢字 \u2615\uFE0F  Lovelace' }), TEST_NOW)

    expect('request' in parsed && parsed.request.fullName).toBe('Ada Lovelace')
    expect(requestFromForm(form({ nom: '🐍🔥' }), TEST_NOW)).toMatchObject({ errors: ['Indiquez votre nom (2 caractères minimum).'] })
  })
})
