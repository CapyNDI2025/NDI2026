import { describe, expect, it } from 'vitest'
import { makeAccount, NOW } from '../../test/lifecycle-fixtures.ts'
import { ONBOARDING_STEP_IDS } from './config.ts'
import { completeStep, ONBOARDING_STEPS, onboardingProgress } from './onboarding.ts'

describe('ONBOARDING_STEPS', () => {
  it('follows the contract order with a title and a description each', () => {
    expect(ONBOARDING_STEPS.map((step) => step.id)).toEqual(ONBOARDING_STEP_IDS)
    expect(ONBOARDING_STEPS[0]?.title).toBe('Compléter mon profil')
    for (const step of ONBOARDING_STEPS) {
      expect(step.description.length).toBeGreaterThan(10)
    }
  })
})

describe('completeStep', () => {
  it('adds the step and bumps updatedAt', () => {
    const account = makeAccount({ onboardingDone: ['profile'] })
    const next = completeStep(account, 'cockpit-tour', NOW + 5)

    expect(next.onboardingDone).toEqual(['profile', 'cockpit-tour'])
    expect(next.updatedAt).toBe(NOW + 5)
    expect(account.onboardingDone).toEqual(['profile'])
  })

  it('returns the same object when the step is already done', () => {
    const account = makeAccount({ onboardingDone: ['profile'] })

    expect(completeStep(account, 'profile', NOW + 5)).toBe(account)
  })
})

describe('onboardingProgress', () => {
  it('starts at zero with the first step next', () => {
    expect(onboardingProgress(makeAccount())).toEqual({ done: 0, total: 4, next: 'profile' })
  })

  it('picks the first undone step in contract order', () => {
    const account = makeAccount({ onboardingDone: ['profile', 'emergency-contact'] })

    expect(onboardingProgress(account)).toEqual({ done: 2, total: 4, next: 'equipment-check' })
  })

  it('has no next step when everything is done', () => {
    const account = makeAccount({ onboardingDone: [...ONBOARDING_STEP_IDS] })

    expect(onboardingProgress(account)).toEqual({ done: 4, total: 4, next: null })
  })
})
