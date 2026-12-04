// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { startRun } from '../testing/game-rules.ts'
import { accept, refuse } from './result.ts'

describe('result', () => {
  it('wraps the run with the verdict and its message', () => {
    const run = startRun()

    expect(accept(run, 'ok')).toEqual({ run, accepted: true, message: 'ok' })
    expect(refuse(run, 'non').run).toBe(run)
    expect(refuse(run, 'non')).toMatchObject({ accepted: false, message: 'non' })
  })
})
