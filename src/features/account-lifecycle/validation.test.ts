import { describe, expect, it } from 'vitest'
import { EMPTY_DRAFT, validateRequest } from './validation.ts'
import type { RequestDraft } from './validation.ts'

const TODAY = '2026-12-03'
const VALID: RequestDraft = {
  fullName: '  Amelie Roche ',
  email: ' amelie@qg.fr ',
  expeditionRole: 'medic',
  missionStart: '2026-12-10',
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
      fullName: 'Amelie Roche',
      email: 'amelie@qg.fr',
      expeditionRole: 'medic',
      missionStart: '2026-12-10',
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
    expect(errorsFor({ missionEnd: '2026-12-10' }).missionEnd).toBeUndefined()
  })

  it('bounds the motivation between 10 and 500 characters', () => {
    expect(errorsFor({ motivation: 'trop court' }).motivation).toBeUndefined()
    expect(errorsFor({ motivation: 'court' }).motivation).toBeDefined()
    expect(errorsFor({ motivation: 'x'.repeat(500) }).motivation).toBeUndefined()
    expect(errorsFor({ motivation: 'x'.repeat(501) }).motivation).toBeDefined()
  })
})
