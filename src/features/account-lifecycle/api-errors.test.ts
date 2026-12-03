import { describe, expect, it } from 'vitest'
import { STATUS_BY_ERROR } from './api-errors.ts'
import type { ApiErrorCode } from './api-errors.ts'

describe('STATUS_BY_ERROR', () => {
  it.each<readonly [ApiErrorCode, number]>([
    ['unknown_user', 401],
    ['forbidden', 403],
    ['not_found', 404],
    ['invalid_transition', 409],
    ['missing_reason', 400],
    ['closure_too_soon', 400],
    ['invalid_request', 400],
  ])('%s -> %i', (code, status) => {
    expect(STATUS_BY_ERROR[code]).toBe(status)
  })
})
