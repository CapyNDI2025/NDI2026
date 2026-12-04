import { describe, expect, it } from 'vitest'
import {
  CHANNEL_NAME,
  DAY_MS,
  HOUR_MS,
  MIN_CLOSURE_DELAY_MS,
  MINUTE_MS,
  ONBOARDING_STEP_IDS,
  REMINDER_BEFORE_MS,
  RETENTION_DAYS,
  SESSION_KEY,
  STORAGE_KEY,
  TICK_INTERVAL_MS,
} from './config.ts'

describe('config', () => {
  it('derives durations from one another', () => {
    expect(MINUTE_MS).toBe(60_000)
    expect(HOUR_MS).toBe(60 * MINUTE_MS)
    expect(DAY_MS).toBe(24 * HOUR_MS)
  })

  it('ticks every 15 seconds, like the server default', () => {
    expect(TICK_INTERVAL_MS).toBe(15 * 1000)
  })

  it('always leaves room for the reminder before a closure', () => {
    expect(MIN_CLOSURE_DELAY_MS).toBeGreaterThan(REMINDER_BEFORE_MS)
  })

  it('keeps the extended retention longer than the standard one', () => {
    expect(RETENTION_DAYS.standard).toBe(30)
    expect(RETENTION_DAYS.extended).toBe(365)
  })

  it('lists each onboarding step once', () => {
    expect(ONBOARDING_STEP_IDS).toHaveLength(4)
    expect(new Set(ONBOARDING_STEP_IDS).size).toBe(ONBOARDING_STEP_IDS.length)
  })

  it('uses distinct browser keys', () => {
    expect(new Set([STORAGE_KEY, SESSION_KEY, CHANNEL_NAME]).size).toBe(3)
  })
})
