import { describe, expect, it } from 'vitest'
import type { Notification, NotificationKind } from '../types.ts'
import { CUES, newCue, notificationIds } from './cues.ts'
import type { CueKind } from './cues.ts'

function note(id: string, kind: NotificationKind, to: readonly string[] = ['u1']): Notification {
  return { id, at: 0, kind, accountId: 'a1', to, subject: kind, lines: [] }
}

describe('CUES', () => {
  it.each<[CueKind, number]>([
    ['activation', 3],
    ['pause', 2],
    ['reject', 1],
    ['reminder', 1],
  ])('defines %s with %i notes and a vibration pattern', (kind, count) => {
    expect(CUES[kind].notes).toHaveLength(count)
    expect(CUES[kind].vibration.length).toBeGreaterThan(0)
  })

  it('rises over the three notes of the activation chime and keeps the rejection lowest', () => {
    const [first, second, third] = CUES.activation.notes.map((item) => item.frequencyHz)
    expect(first).toBeLessThan(second ?? 0)
    expect(second).toBeLessThan(third ?? 0)
    const lowest = Math.min(...Object.values(CUES).flatMap((cue) => cue.notes.map((item) => item.frequencyHz)))
    expect(CUES.reject.notes[0]?.frequencyHz).toBe(lowest)
  })
})

describe('notificationIds', () => {
  it('collects the ids', () => {
    expect(notificationIds([note('n1', 'request_paused'), note('n2', 'request_paused')])).toEqual(new Set(['n1', 'n2']))
  })
})

describe('newCue', () => {
  const known = new Set(['old'])

  it.each<[NotificationKind, CueKind]>([
    ['activation_recap', 'activation'],
    ['request_paused', 'pause'],
    ['request_rejected', 'reject'],
    ['closure_reminder', 'reminder'],
  ])('maps a new %s notification to %s', (kind, cue) => {
    expect(newCue(known, [note('old', 'request_paused'), note('new', kind)], 'u1')).toBe(cue)
  })

  it('plays nothing on the first load', () => {
    expect(newCue(null, [note('n1', 'request_rejected')], 'u1')).toBeNull()
  })

  it('plays nothing for a visitor, an already seen id, another recipient or a silent kind', () => {
    expect(newCue(known, [note('new', 'request_rejected')], null)).toBeNull()
    expect(newCue(known, [note('old', 'request_rejected')], 'u1')).toBeNull()
    expect(newCue(known, [note('new', 'request_rejected', ['u2'])], 'u1')).toBeNull()
    expect(newCue(known, [note('new', 'review_started')], 'u1')).toBeNull()
  })

  it('keeps the strongest cue of a batch', () => {
    const batch = [note('a', 'activation_recap'), note('b', 'request_paused'), note('c', 'request_rejected')]
    expect(newCue(known, batch, 'u1')).toBe('reject')
    expect(newCue(known, batch.slice(0, 2), 'u1')).toBe('pause')
  })
})
