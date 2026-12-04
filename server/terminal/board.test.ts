// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { demoState } from '../testing/terminal.ts'
import { finishedRun, outingRun } from '../testing/terminal-runs.ts'
import { boardRows } from './board.ts'

describe('boardRows', () => {
  it('ranks the curl adventurers like /qg, with their live incident, and skips runs without an account', () => {
    const storm = { ...outingRun({ type: 'storm', mistakes: 1, device: null }), accountId: 'demo-paused' }
    const champion = finishedRun({ discoveries: ['oasis', 'fossile', 'gravure'], incidentsHandled: 4, daysLived: 7 })
    const orphan = { ...finishedRun(), accountId: 'parti-depuis' }

    const rows = boardRows(demoState(), [storm, champion, orphan])

    expect(rows.map((row) => row.name)).toEqual(['Léa Martin', 'Inès Roux'])
    expect(rows[0]).toMatchObject({ number: 1, role: 'explorer', day: 7, totalDays: 7, phase: 'mission-over', incident: null })
    expect(rows[0]!.score).toBeGreaterThan(rows[1]!.score)
    expect(rows[0]!.rank).not.toBe('')
    expect(rows[1]).toMatchObject({ number: 2, phase: 'outing', incident: 'tempête de sable · erreurs 1/2' })
  })
})
