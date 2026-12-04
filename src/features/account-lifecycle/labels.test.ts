import { describe, expect, it } from 'vitest'
import {
  ACTOR_ROLE_LABELS,
  EQUIPMENT_LABELS,
  EVENT_LABELS,
  EXPEDITION_ROLE_LABELS,
  RETENTION_LABELS,
  STATUS_LABELS,
} from './labels.ts'

const LABEL_TABLES = {
  STATUS_LABELS,
  RETENTION_LABELS,
  EXPEDITION_ROLE_LABELS,
  EQUIPMENT_LABELS,
  ACTOR_ROLE_LABELS,
  EVENT_LABELS,
} as const

describe('labels', () => {
  it.each(Object.entries(LABEL_TABLES))('%s provides a non-empty French label for every key', (_name, table) => {
    const values: readonly string[] = Object.values(table)

    expect(values.length).toBeGreaterThan(0)
    for (const label of values) {
      expect(label.trim()).not.toBe('')
    }
  })

  it('names each status the way the requester reads it', () => {
    expect(STATUS_LABELS.submitted).toBe('En attente de prise en charge')
    expect(STATUS_LABELS.in_review).toBe("En cours d'examen")
    expect(STATUS_LABELS.paused).toBe('En pause')
    expect(STATUS_LABELS.rejected).toBe('Refusée')
    expect(STATUS_LABELS.active).toBe('Compte actif')
  })
})
