import { describe, expect, it } from 'vitest'
import { createInitialPulseState } from '../namib-pulse/defaults.ts'
import { explorerLinks, wireStart } from './diagram.ts'

describe('explorerLinks', () => {
  it('chiffre les six domaines du sujet avec la simulation NamibPulse X1', () => {
    const state = createInitialPulseState('2026-12-04T03:00:00.000Z')

    expect(explorerLinks(state).map(({ label, value }) => `${label} : ${value.replaceAll('\u00a0', ' ')}`)).toEqual([
      'Énergie : Batteries du matériel 91 %',
      'Santé : 74 BPM',
      'Habitat : Camp 0/3',
      'Alimentation : Réserves 82 %',
      'Sécurité : Vigilance 97 %',
      'Eau : 78 %',
    ])
  })

  it('suit le camp vérifié et la batterie la plus faible', () => {
    const initial = createInitialPulseState('2026-12-04T03:00:00.000Z')
    const state = {
      ...initial,
      campTasks: initial.campTasks.map((task) => ({ ...task, checked: task.id !== 'wind' })),
      connectedGear: initial.connectedGear.map((gear) => (gear.id === 'rover' ? { ...gear, batteryPct: 12 } : gear)),
    }

    const values = explorerLinks(state).map((link) => link.value)

    expect(values).toContain('Camp 2/3')
    expect(values).toContain('Batteries du matériel 12\u00a0%')
  })
})

describe('wireStart', () => {
  it.each([
    { side: 'left', row: 1, start: { x: 30, y: 17 } },
    { side: 'right', row: 2, start: { x: 70, y: 50 } },
    { side: 'left', row: 3, start: { x: 30, y: 83 } },
  ] as const)('part du bord intérieur de la colonne $side, au milieu du rang $row', ({ side, row, start }) => {
    expect(wireStart({ side, row })).toEqual(start)
  })
})
