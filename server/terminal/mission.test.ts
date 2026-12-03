// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createInitialMissionState } from '../../src/features/namib-flow/defaults.ts'
import { getMascotGuidance } from '../../src/features/namib-flow/logic.ts'
import { expectTerminalText } from '../testing/terminal.ts'
import { decisionLines, missionScreen } from './mission.ts'

const NOW = '2026-12-03T12:00:00.000Z'

describe('missionScreen', () => {
  it('renders the explorer cockpit from the same mission logic as the site', () => {
    const text = expectTerminalText(missionScreen('https://namib.example.org', NOW))
    const state = createInitialMissionState(NOW)

    expect(text).toContain(`Cockpit de Léa · Jour ${state.dayNumber}/121`)
    expect(text).toContain(getMascotGuidance(state).message.slice(0, 30))
    expect(text).toContain('43 °C / 67 °C')
    expect(text).toContain('Risque        élevé')
    expect(text).toMatch(/\[!\] Panneaux solaires +Rendement réduit/)
    expect(text).toMatch(/\[✓\] Éoliennes/)
    expect(text).toMatch(/Smartphone terrain +[█░]{30} 92 %/)
    expect(text).toContain('NO-GO · départ suspendu')
    expect(text).toContain('- Le paquetage physique n’est pas complet.')
  })

  it('authorises the departure once every check is green', () => {
    const state = createInitialMissionState(NOW)
    const ready = { ...state, physicalItems: state.physicalItems.map((item) => ({ ...item, checked: true })) }

    expect(expectTerminalText(decisionLines(ready).join('\n'))).toBe('GO · départ autorisé')
  })
})
