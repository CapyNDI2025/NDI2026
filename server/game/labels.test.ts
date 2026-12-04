// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { FATIGUE_LABELS, HYDRATION_LABELS, INCIDENT_LABELS, ROLE_PERKS } from './labels.ts'

describe('labels', () => {
  it('names every level, incident and perk in French', () => {
    expect(Object.values(FATIGUE_LABELS)).toEqual(['frais', 'fatigué', 'épuisé'])
    expect(Object.values(HYDRATION_LABELS)).toEqual(['bonne', 'moyenne', 'faible'])
    expect(Object.keys(INCIDENT_LABELS).toSorted()).toEqual(['battery', 'deadman', 'heatstroke', 'snake', 'storm'])
    expect(Object.keys(ROLE_PERKS).toSorted()).toEqual(['explorer', 'logistician', 'medic', 'scientist'])
    for (const text of [...Object.values(INCIDENT_LABELS), ...Object.values(ROLE_PERKS)]) expect(text.length).toBeGreaterThan(3)
  })
})
