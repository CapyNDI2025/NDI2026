import { describe, expect, it } from 'vitest'
import { EMPTY_DRAFT, resolveStep, validateRequest } from './validation.ts'
import type { RequestDraft } from './validation.ts'

const TODAY = '2026-12-03'
const FULL_NAME = 'Amelie Roche'
const MISSION_START = '2026-12-10'
const VALID: RequestDraft = {
  fullName: `  ${FULL_NAME} `,
  email: ' amelie@qg.fr ',
  expeditionRole: 'medic',
  missionStart: MISSION_START,
  missionEnd: '2026-12-20',
  equipment: ['gps-beacon'],
  motivation: '  Soutien médical pour la traversée.  ',
}

const errorsFor = (patch: Partial<RequestDraft>) => validateRequest({ ...VALID, ...patch }, TODAY).errors

describe('validateRequest', () => {
  it('returns a trimmed request when the draft is valid', () => {
    const { request, errors } = validateRequest(VALID, TODAY)
    expect(errors).toEqual({})
    expect(request).toEqual({
      fullName: FULL_NAME,
      email: 'amelie@qg.fr',
      expeditionRole: 'medic',
      missionStart: MISSION_START,
      missionEnd: '2026-12-20',
      equipment: ['gps-beacon'],
      motivation: 'Soutien médical pour la traversée.',
    })
  })

  it('reports every error on an empty draft', () => {
    const { request, errors } = validateRequest(EMPTY_DRAFT, TODAY)
    expect(request).toBeNull()
    expect(Object.keys(errors).toSorted()).toEqual(
      ['email', 'expeditionRole', 'fullName', 'missionEnd', 'missionStart', 'motivation'].toSorted(),
    )
  })

  it('requires a name of at least 2 characters after trimming', () => {
    expect(errorsFor({ fullName: ' A ' }).fullName).toBeDefined()
    expect(errorsFor({ fullName: 'Al' }).fullName).toBeUndefined()
  })

  it.each(['plain', 'a@b', 'a b@c.fr', '@c.fr', 'a@.fr', 'a@@c.fr'])('rejects email %s', (email) => {
    expect(errorsFor({ email }).email).toBeDefined()
  })

  it('accepts a simple email', () => {
    expect(errorsFor({ email: 'x@y.z' }).email).toBeUndefined()
  })

  it('answers quickly on a pathological email', () => {
    const start = performance.now()
    errorsFor({ email: `${'a'.repeat(50_000)}@${'b'.repeat(50_000)}` })
    expect(performance.now() - start).toBeLessThan(500)
  })

  it('requires a role', () => {
    expect(errorsFor({ expeditionRole: '' }).expeditionRole).toBeDefined()
  })

  it('rejects a missing or past start date and accepts today', () => {
    expect(errorsFor({ missionStart: '' }).missionStart).toBeDefined()
    expect(errorsFor({ missionStart: '2026-12-02' }).missionStart).toBeDefined()
    expect(errorsFor({ missionStart: TODAY, missionEnd: TODAY }).missionStart).toBeUndefined()
  })

  it('rejects a missing end date or one before the start', () => {
    expect(errorsFor({ missionEnd: '' }).missionEnd).toBeDefined()
    expect(errorsFor({ missionEnd: '2026-12-09' }).missionEnd).toBeDefined()
    expect(errorsFor({ missionEnd: MISSION_START }).missionEnd).toBeUndefined()
  })

  it('bounds the motivation between 10 and 500 characters', () => {
    expect(errorsFor({ motivation: 'trop court' }).motivation).toBeUndefined()
    expect(errorsFor({ motivation: 'court' }).motivation).toBeDefined()
    expect(errorsFor({ motivation: 'x'.repeat(500) }).motivation).toBeUndefined()
    expect(errorsFor({ motivation: 'x'.repeat(501) }).motivation).toBeDefined()
  })

  it('rejects impossible calendar dates', () => {
    expect(errorsFor({ missionStart: '2026-02-31' }).missionStart).toBeDefined()
    expect(errorsFor({ missionEnd: '2026-13-01' }).missionEnd).toBeDefined()
  })
})

describe('resolveStep', () => {
  it('moves to the next step with the first field of that step focused', () => {
    expect(resolveStep(EMPTY_DRAFT, TODAY, 0).step).toBe(0)
    const next = resolveStep(VALID, TODAY, 0)
    expect(next).toMatchObject({ request: expect.anything(), step: 1, errors: {}, focus: 'expeditionRole' })
    expect(resolveStep(VALID, TODAY, 1)).toMatchObject({ step: 2, focus: 'equipment' })
  })

  it('stays on the step and only exposes its errors, focusing the first one', () => {
    const result = resolveStep(EMPTY_DRAFT, TODAY, 0)
    expect(result.request).toBeNull()
    expect(result.errors.fullName).toBeDefined()
    expect(result.errors.email).toBeDefined()
    expect(result.focus).toBe('fullName')
    const second = resolveStep({ ...VALID, missionEnd: '' }, TODAY, 1)
    expect(second).toMatchObject({ step: 1, focus: 'missionEnd' })
    expect(second.errors.motivation).toBeUndefined()
  })

  it('returns the request when the last step is valid', () => {
    const result = resolveStep(VALID, TODAY, 2)
    expect(result.request?.fullName).toBe(FULL_NAME)
  })

  it('goes back to the earliest step in error when submitting from the last one', () => {
    const result = resolveStep({ ...VALID, email: 'oops', motivation: '' }, TODAY, 2)
    expect(result).toMatchObject({ request: null, step: 0, focus: 'email' })
    expect(result.errors.email).toBeDefined()
    expect(result.errors.fullName).toBeUndefined()
  })
})
