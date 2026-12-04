// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { NamibMissionState } from '../../src/features/namib-flow/types.ts'
import type { RunState } from '../game/types.ts'
import { expectTerminalText } from '../testing/terminal.ts'
import { cardRun, eveningRun, finishedRun, leaRun, outingRun, readyMission } from '../testing/terminal-runs.ts'
import { phaseLines } from './journee-blocks.ts'

/** Le bloc d'état visible, déjà contrôlé : texte brut, 80 colonnes au plus. */
function block(run: RunState): string {
  return expectTerminalText(phaseLines(run).join('\n'))
}

const MORNING = leaRun().mission

/** Le bloc de l'étape santé, la mission retouchée par `patch`. */
function healthBlock(patch: Partial<NamibMissionState> = {}): string {
  return block(cardRun('health-check', patch))
}

describe('phaseLines in the morning', () => {
  it('shows the health measured by QrX16, then what was declared once confirmed', () => {
    const measured = healthBlock()
    const declared = healthBlock({ health: { ...MORNING.health, fatigue: 'tired', hydration: 'low', confirmed: true } })

    expect(measured).toMatch(/^▌ ÉTAPE 1\/6 · BILAN SANTÉ MATINAL\n/)
    expect(measured).toMatch(/Mesure QrX16 +frais, hydratation bonne/)
    expect(measured).not.toContain('Déclaré')
    expect(measured).toMatch(/Air \/ sol +\d+ °C \/ \d+ °C {4}vent \d+ km\/h/)
    expect(declared).toMatch(/Déclaré +fatigué, hydratation faible/)
  })

  it.each([
    ['normal', 'normal'],
    ['elevated', 'élevé'],
    ['critical', 'critique'],
  ] as const)('translates the %s weather risk', (risk, label) => {
    expect(healthBlock({ weather: { ...MORNING.weather, risk } })).toMatch(new RegExp(`Risque +${label}\\n`))
  })

  it('marks each camp system as working or broken', () => {
    const systems = MORNING.campSystems.map((system, index) => ({ ...system, status: index === 0 ? 'anomaly' as const : 'ok' as const }))
    const text = block(cardRun('camp-maintenance', { campSystems: systems }))

    expect(text).toContain('[!] Panneaux solaires')
    expect(text).toContain('[✓] Éoliennes')
    expect(text).toContain('Prévision')
  })
})

describe('phaseLines before leaving', () => {
  it('points at the chosen outing profile', () => {
    expect(block(cardRun('expedition-select', { expeditionProfile: 'raid-4d' }))).toMatch(/▸ Raid 4 jours avec QrX16 +\S/)
    expect(block(cardRun('expedition-select'))).toMatch(/▸ Reconnaissance 3h +\S/)
  })

  it('checks the pack, gauges each device and states the needs', () => {
    const devices = MORNING.connectedDevices.map((device) => {
      if (device.id === 'smartphone') return { ...device, batteryPct: 12 }
      return device.id === 'radio' ? { ...device, status: 'anomaly' as const } : device
    })
    const items = MORNING.physicalItems.map((item, index) => ({ ...item, checked: index === 0 }))
    const text = block(cardRun('pack-check', { connectedDevices: devices, physicalItems: items }))

    expect(text).toContain(`[✓] ${items[0]?.label}`)
    expect(text).toContain(`[ ] ${items[1]?.label}`)
    expect(text).toMatch(/Smartphone terrain +█+░+ 12 %/)
    expect(text).toMatch(/Besoins : [\d.]+ L d’eau · \d+ ration\(s\) · \d+ Wh/)
  })

  it('gives the GO when everything is ready, and the NO-GO with its reasons otherwise', () => {
    const go = block(cardRun('go-no-go', readyMission(MORNING)))
    const noGo = block(cardRun('go-no-go', { ...readyMission(MORNING), physicalItems: MORNING.physicalItems }))

    expect(go).toContain('GO · départ autorisé')
    expect(go).not.toContain('- ')
    expect(noGo).toContain('NO-GO · départ suspendu')
    expect(noGo).toContain('- Le paquetage physique n’est pas complet.')
  })

  it('has no state block on the raid card, which belongs to the outing', () => {
    expect(phaseLines(cardRun('raid-cockpit'))).toHaveLength(1)
  })
})

describe('phaseLines during the outing', () => {
  it('gauges the progress when all is calm', () => {
    const text = block(outingRun())

    expect(text).toMatch(/Progression +█+░+ 45 %/)
    expect(text).not.toContain('Imprévu')
  })

  it('lists the instructions of a site alert', () => {
    const text = block(outingRun({ type: 'snake', mistakes: 1, device: null }))

    expect(text).toContain('Imprévu : serpent · erreurs 1/2')
    expect(text).toMatch(/\n {2}- \S/)
  })

  it('asks to recharge the device of a critical battery', () => {
    expect(block(outingRun({ type: 'battery', mistakes: 0, device: 'radio' }))).toMatch(/Radio satellite à \d+ % : recharge-la\./)
  })

  it('asks a silent adventurer to answer QrX16', () => {
    expect(block(outingRun({ type: 'deadman', mistakes: 0, device: null }))).toContain('QrX16 ne te sent plus bouger : réponds-lui.')
  })
})

describe('phaseLines in the evening', () => {
  it.each([
    ['none', 'Journée au camp.'],
    ['postponed', 'Sortie reportée : journée au camp, en sécurité.'],
    ['evacuated', 'Évacuation : la sortie est perdue.'],
    ['rescued', 'Récupéré par l’hélicoptère du QG : sortie terminée sans gain.'],
  ] as const)('tells how the day ended: %s', (outcome, text) => {
    const evening = block(eveningRun(outcome))

    expect(evening).toMatch(/^▌ BILAN DE LA JOURNÉE\n/)
    expect(evening).toContain(text)
    expect(evening).toContain('Demain : jour 2/7.')
    expect(evening).not.toContain('Découverte du jour')
  })

  it('names the last discovery of a successful outing, if any', () => {
    const stats = { ...leaRun().stats, discoveries: ['Géode', 'Oasis cachée'] }

    expect(block(eveningRun('success', { stats }))).toContain('Sortie réussie !\n  Découverte du jour : Oasis cachée')
    expect(block(eveningRun('success'))).not.toContain('Découverte du jour')
  })

  it('jumps four days after a raid, one if it was postponed, and announces the end of the mission', () => {
    const raid = { ...leaRun().mission, expeditionProfile: 'raid-4d' as const }

    expect(block(eveningRun('success', { mission: raid }))).toContain('Demain : jour 5/7.')
    expect(block(eveningRun('postponed', { mission: raid }))).toContain('Demain : jour 2/7.')
    expect(block(eveningRun('success', { mission: raid, day: 4 }))).toContain('Demain : fin de la mission.')
    expect(block(eveningRun('none', { day: 7 }))).toContain('Demain : fin de la mission.')
  })
})

describe('phaseLines at the end of the mission', () => {
  it('sums up the whole mission with its score and rank', () => {
    const text = block(finishedRun({ daysLived: 7, outingsDone: 3, discoveries: ['Géode'], incidentsHandled: 2, evacuations: 1, points: 40 }))

    expect(text).toContain('Mission accomplie ! Bravo, l’expédition est terminée.')
    expect(text).toMatch(/Jours vécus +7\n/)
    expect(text).toMatch(/Sorties +3 réussie\(s\)/)
    expect(text).toMatch(/Découvertes +Géode\n/)
    expect(text).toMatch(/Imprévus +2 maîtrisé\(s\)/)
    expect(text).toMatch(/Évacuations +1\n/)
    expect(text).toMatch(/Score +85\n/)
    expect(text).toMatch(/Rang +Éclaireur/)
  })

  it('says « aucune » without discoveries and wraps a long list under its label', () => {
    const many = Array.from({ length: 10 }, (_, index) => `Fossile de welwitschia ${index}`)

    expect(block(finishedRun())).toMatch(/Découvertes +aucune\n/)
    expect(block(finishedRun({ discoveries: many }))).toMatch(/Découvertes +Fossile.*\n {16}Fossile/)
  })
})
