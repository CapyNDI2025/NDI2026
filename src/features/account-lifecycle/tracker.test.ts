import { describe, expect, it } from 'vitest'
import { makeAccount, NOW } from '../../test/lifecycle-fixtures.ts'
import { ONBOARDING_STEP_IDS } from './config.ts'
import { trackerView } from './tracker.ts'
import type { Account, AccountStatus, HistoryEntry, TrackerStepState } from './types.ts'

function entry(id: string, at: number, from: AccountStatus | null, to: AccountStatus, note: string | null = null): HistoryEntry {
  return { id, at, actorId: 'staff-admin', from, to, note }
}

function states(account: Account): readonly TrackerStepState[] {
  return trackerView(account).steps.map((step) => step.state)
}

const SUBMITTED = entry('e1', NOW, null, 'submitted')
const REVIEW = entry('e2', NOW + 1000, 'submitted', 'in_review')
const ACTIVE = entry('e3', NOW + 2000, 'in_review', 'active')

describe('trackerView', () => {
  it('lists the four steps in order with their labels', () => {
    const view = trackerView(makeAccount())
    expect(view.steps.map((step) => step.label)).toEqual([
      'Demande envoyée',
      'Examen par le QG',
      'Validation du compte',
      'Prise en main',
    ])
    expect(view.statusLabel).toBe('En attente de prise en charge')
    expect(view.reason).toBeNull()
  })

  it.each<[AccountStatus, readonly TrackerStepState[]]>([
    ['submitted', ['done', 'waiting', 'upcoming', 'upcoming']],
    ['in_review', ['done', 'current', 'upcoming', 'upcoming']],
    ['paused', ['done', 'paused', 'upcoming', 'upcoming']],
    ['rejected', ['done', 'done', 'rejected', 'upcoming']],
    ['active', ['done', 'done', 'done', 'current']],
    ['closure_scheduled', ['done', 'done', 'done', 'current']],
    ['closed', ['done', 'done', 'done', 'done']],
  ])('maps %s to its step states', (status, expected) => {
    expect(states(makeAccount({ status }))).toEqual(expected)
  })

  it('marks onboarding done only when every step is completed', () => {
    const almost = makeAccount({ status: 'active', onboardingDone: ONBOARDING_STEP_IDS.slice(0, 3) })
    const complete = makeAccount({ status: 'closure_scheduled', onboardingDone: ONBOARDING_STEP_IDS })
    expect(states(almost)[3]).toBe('current')
    expect(states(complete)[3]).toBe('done')
  })

  it('exposes the timestamp of the matching history entries', () => {
    const view = trackerView(makeAccount({ status: 'active', history: [SUBMITTED, REVIEW, ACTIVE] }))
    expect(view.steps.map((step) => step.at)).toEqual([NOW, NOW + 1000, NOW + 2000, null])
  })

  it('uses the rejection entry timestamp for the rejected validation step', () => {
    const rejected = entry('e3', NOW + 3000, 'in_review', 'rejected', 'Dossier incomplet')
    const view = trackerView(makeAccount({ status: 'rejected', history: [SUBMITTED, REVIEW, rejected] }))
    expect(view.steps[2]?.at).toBe(NOW + 3000)
    expect(view.reason).toBe('Dossier incomplet')
  })

  it('keeps null timestamps when history has no matching entry', () => {
    const view = trackerView(makeAccount({ status: 'in_review', history: [] }))
    expect(view.steps.map((step) => step.at)).toEqual([null, null, null, null])
  })

  it('reports the note of the latest pause when paused several times', () => {
    const history = [
      SUBMITTED,
      REVIEW,
      entry('e3', NOW + 2000, 'in_review', 'paused', 'Pièce manquante'),
      entry('e4', NOW + 3000, 'paused', 'in_review'),
      entry('e5', NOW + 4000, 'in_review', 'paused', 'Certificat médical à fournir'),
    ]
    const view = trackerView(makeAccount({ status: 'paused', history }))
    expect(view.reason).toBe('Certificat médical à fournir')
    expect(view.statusLabel).toBe('En pause')
  })

  it('returns no reason when the pause has no note, or the request is neither paused nor rejected', () => {
    const paused = makeAccount({ status: 'paused', history: [entry('e2', NOW, 'in_review', 'paused')] })
    expect(trackerView(paused).reason).toBeNull()
    expect(trackerView(makeAccount({ status: 'active', history: [ACTIVE] })).reason).toBeNull()
  })

  it('drops the pause reason once the request is back under review', () => {
    const history = [SUBMITTED, entry('e2', NOW + 1, 'in_review', 'paused', 'Pièce manquante'), entry('e3', NOW + 2, 'paused', 'in_review')]
    expect(trackerView(makeAccount({ status: 'in_review', history })).reason).toBeNull()
  })

  it('keeps the first validation date after a closure is scheduled, cancelled and rescheduled', () => {
    const history = [
      SUBMITTED,
      REVIEW,
      ACTIVE,
      entry('e4', NOW + 3000, 'active', 'closure_scheduled'),
      entry('e5', NOW + 4000, 'closure_scheduled', 'active'),
      entry('e6', NOW + 5000, 'active', 'closure_scheduled'),
    ]
    const view = trackerView(makeAccount({ status: 'closure_scheduled', history }))
    expect(view.steps[2]?.at).toBe(NOW + 2000)
  })
})
