import { describe, expect, it } from 'vitest'
import { createInitialPulseState } from './defaults.ts'
import { PACK_LIMIT_KG, describePackLoad, formatKg, isMissingEssential, isPackReady, packWeightKg } from './pack.ts'
import type { PackItem } from './types.ts'

const items = createInitialPulseState('2026-12-04T00:00:00.000Z').packItems

function packed(ids: readonly string[]): readonly PackItem[] {
  return items.map((item) => ({ ...item, checked: ids.includes(item.id) }))
}

describe('pack weight', () => {
  it('fits every essential under the limit but no extra', () => {
    const essentials = packed(items.filter((i) => i.essential).map((i) => i.id))
    expect(packWeightKg(essentials)).toBe(8.5)
    expect(isPackReady(essentials)).toBe(true)
    for (const extra of items.filter((i) => !i.essential)) {
      const heavier = essentials.map((i) => (i.id === extra.id ? { ...i, checked: true } : i))
      expect(packWeightKg(heavier)).toBeGreaterThan(PACK_LIMIT_KG)
      expect(isPackReady(heavier)).toBe(false)
    }
  })

  it('refuses a pack missing an essential', () => {
    const light = packed(['water'])
    expect(isMissingEssential(light)).toBe(true)
    expect(isPackReady(light)).toBe(false)
  })

  it('formats weights the French way', () => {
    expect(formatKg(8.5)).toBe('8,5 kg')
    expect(formatKg(10)).toBe('10 kg')
  })
})

describe('describePackLoad', () => {
  it('states the packed weight against the limit', () => {
    const items = createInitialPulseState().packItems.map((item) => ({ ...item, checked: item.id === 'kit' }))
    expect(describePackLoad(items)).toBe('1,5 kg sur 10 kg')
  })
})
