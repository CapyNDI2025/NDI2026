// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { CardId, WeatherState } from '../../src/features/namib-flow/types.ts'
import { act, actAll, CALM_WEATHER, calmRun, GAME_NOW, startRun, withMission } from '../testing/game-rules.ts'
import { applyCardAction } from './cards.ts'
import { planDay } from './day.ts'
import type { RunState } from './types.ts'

const HOT: WeatherState = { ...CALM_WEATHER, airTempC: 44, groundTempC: 64, humidityPct: 10, risk: 'elevated' }
const TO_PACK = ['action=valider', 'action=valider', 'action=valider']
const TO_GO = [...TO_PACK, 'action=cocher&objet=tout', 'action=valider']

function at(card: CardId, run: RunState = calmRun()): RunState {
  return withMission(run, { currentCard: card })
}

function lowRadio(run: RunState): RunState {
  const connectedDevices = run.mission.connectedDevices.map((device) =>
    device.id === 'radio' ? { ...device, batteryPct: 12, status: 'anomaly' as const } : device,
  )
  return withMission(run, { connectedDevices })
}

function exhausted(run: RunState): RunState {
  return { ...run, condition: { fatigue: 'exhausted', hydration: 'low' } }
}

describe('applyCardAction: the morning path', () => {
  it('walks the six steps of a calm day up to a recon outing', () => {
    const run = calmRun()
    const result = actAll(run, [...TO_GO, 'action=valider'])

    expect(result).toMatchObject({ accepted: true, message: 'GO : départ en Reconnaissance 3h.' })
    expect(result.run.phase).toBe('outing')
    expect(result.run.mission.currentCard).toBe('raid-cockpit')
    expect(result.run.pending).toEqual(planDay(run.seed, 1).recon)
  })

  it('loads the raid incidents of the day when the raid is chosen', () => {
    const run = calmRun()
    const raid = actAll(run, ['action=valider', 'action=valider', 'action=sortie&profil=raid', 'action=valider', 'action=cocher&objet=tout', 'action=valider', 'action=valider'])

    expect(raid.run.phase).toBe('outing')
    expect(raid.run.pending).toEqual(planDay(run.seed, 1).raid)
  })

  it('names the next step after each validation', () => {
    expect(act(calmRun(), 'action=valider').message).toBe('Étape validée. Suite : Maintenance camp & survie.')
  })

  it('refuses any action that does not belong to the morning, leaving the run untouched', () => {
    const run = startRun()
    const result = act(run, 'action=avancer')

    expect(result).toEqual({ run, accepted: false, message: 'Pas maintenant : Bilan santé matinal.' })
    expect(result.run).toBe(run)
    expect(applyCardAction(run, { kind: 'dormir' }, GAME_NOW).run).toBe(run)
  })
})

describe('applyCardAction: health check', () => {
  it('refuses a health report better than what QrX16 measures', () => {
    const run = exhausted(startRun())

    expect(act(run, 'action=sante&fatigue=frais&hydratation=faible')).toMatchObject({
      accepted: false, message: 'QrX16 mesure plutôt : épuisé, hydratation faible.',
    })
    expect(act(run, 'action=sante&fatigue=epuise&hydratation=moyenne').accepted).toBe(false)
  })

  it('accepts the measured state or a worse one', () => {
    const run = { ...startRun(), condition: { fatigue: 'tired', hydration: 'moderate' } } as const
    const worse = act(run, 'action=sante&fatigue=epuise&hydratation=moyenne')

    expect(worse).toMatchObject({ accepted: true, message: 'Bilan santé enregistré.' })
    expect(worse.run.mission.health).toMatchObject({ fatigue: 'exhausted', hydration: 'moderate', confirmed: true })
    expect(act(run, 'action=sante&fatigue=fatigue&hydratation=moyenne').accepted).toBe(true)
  })

  it('raises the heatstroke alert when an exhausted, dry adventurer faces the heat', () => {
    const result = act(exhausted(withMission(startRun(), { weather: HOT })), 'action=sante&fatigue=epuise&hydratation=faible')

    expect(result.accepted).toBe(true)
    expect(result.message).toMatch(/^Bilan santé enregistré\. Alerte : .+\.$/)
    expect(result.run.mission.activeAlert?.type).toBe('heatstroke')
  })

  it('only takes a health report at the health check', () => {
    expect(act(at('camp-maintenance'), 'action=sante&fatigue=frais&hydratation=bonne').message).toBe(
      'Pas maintenant : Maintenance camp & survie.',
    )
  })
})

describe('applyCardAction: alerts', () => {
  const alerted = act(exhausted(withMission(startRun(), { weather: HOT })), 'action=sante&fatigue=epuise&hydratation=faible').run

  it('blocks validation while an alert is active', () => {
    const result = act(alerted, 'action=valider')

    expect(result.accepted).toBe(false)
    expect(result.message).toMatch(/^Alerte en cours : .+\. Commande : action=acquitter$/)
  })

  it('acknowledges the alert at any step', () => {
    const result = act(withMission(alerted, { currentCard: 'pack-check' }), 'action=acquitter')

    expect(result.accepted).toBe(true)
    expect(result.message).toMatch(/^Alerte acquittée : /)
    expect(result.run.mission.activeAlert).toBeNull()
  })

  it('has nothing to acknowledge without an alert', () => {
    expect(act(startRun(), 'action=acquitter')).toMatchObject({ accepted: false, message: 'Aucune alerte en cours.' })
  })
})

describe('applyCardAction: camp maintenance', () => {
  const broken = at('camp-maintenance', withMission(startRun(), { campSystems: startRun().mission.campSystems.map((system) => ({ ...system, status: system.id === 'wind' ? 'anomaly' : 'ok' })) }))

  it('refuses to validate with an anomaly, naming the system and the repair command', () => {
    const result = act(broken, 'action=valider')

    expect(result.accepted).toBe(false)
    expect(result.message).toContain('Éoliennes')
    expect(result.message).toMatch(/Commande : action=reparer&systeme=wind$/)
  })

  it('repairs a broken system, then lets the camp through', () => {
    const repaired = act(broken, 'action=reparer&systeme=wind')

    expect(repaired).toMatchObject({ accepted: true, message: 'Éoliennes : réparé.' })
    expect(act(repaired.run, 'action=valider').accepted).toBe(true)
  })

  it('refuses an unknown system or one already nominal', () => {
    expect(act(broken, 'action=reparer&systeme=moteur')).toMatchObject({
      accepted: false, message: 'Système inconnu : moteur. Systèmes : solar, wind, qrx16, ch2019.',
    })
    expect(act(broken, 'action=reparer&systeme=solar')).toMatchObject({ accepted: false, message: 'Panneaux solaires : déjà nominal.' })
  })
})

describe('applyCardAction: expedition choice', () => {
  it('switches the profile only at the expedition step', () => {
    const chosen = act(at('expedition-select'), 'action=sortie&profil=raid')

    expect(chosen).toMatchObject({ accepted: true, message: 'Sortie choisie : Raid 4 jours avec QrX16.' })
    expect(chosen.run.mission.expeditionProfile).toBe('raid-4d')
    expect(act(at('pack-check'), 'action=sortie&profil=raid').message).toBe('Pas maintenant : Vérification du paquetage.')
  })
})

describe('applyCardAction: pack check', () => {
  const pack = at('pack-check')

  it('checks the four items at once, then has nothing left to check', () => {
    const all = act(pack, 'action=cocher&objet=tout')

    expect(all).toMatchObject({ accepted: true, message: 'Paquetage coché : 4 objet(s).' })
    expect(all.run.mission.physicalItems.every((item) => item.checked)).toBe(true)
    expect(act(all.run, 'action=cocher&objet=tout')).toMatchObject({ accepted: false, message: 'Tout le paquetage est déjà coché.' })
  })

  it('toggles a single named item', () => {
    const checked = act(pack, 'action=cocher&objet=eau')
    const unchecked = act(checked.run, 'action=cocher&objet=eau')

    expect(checked.message).toBe('Réserve d’eau : coché.')
    expect(unchecked.message).toBe('Réserve d’eau : décoché.')
    expect(unchecked.run.mission.physicalItems[0]?.checked).toBe(false)
  })

  it('refuses an item missing from the pack and any pack command elsewhere', () => {
    expect(applyCardAction(pack, { kind: 'cocher', item: 'tente' }, GAME_NOW)).toEqual({ run: pack, accepted: false, message: 'Objet inconnu : tente.' })
    expect(act(startRun(), 'action=cocher&objet=tout').accepted).toBe(false)
    expect(act(startRun(), 'action=recharger&appareil=radio').accepted).toBe(false)
  })

  it('puts a weak device on its backup cell but never drains a healthy one', () => {
    const restored = act(lowRadio(pack), 'action=recharger&appareil=radio')

    expect(restored).toMatchObject({ accepted: true, message: 'Radio satellite : batterie de secours à 85 %.' })
    expect(restored.run.mission.connectedDevices[1]).toMatchObject({ batteryPct: 85, status: 'ok' })
    expect(act(pack, 'action=recharger&appareil=smartphone')).toMatchObject({
      accepted: false, message: 'Smartphone terrain : batterie suffisante (92 %).',
    })
  })

  it('refuses a device missing from a damaged stored run', () => {
    const noPhone = withMission(pack, { connectedDevices: pack.mission.connectedDevices.filter((device) => device.id !== 'smartphone') })

    expect(act(noPhone, 'action=recharger&appareil=smartphone')).toMatchObject({ accepted: false, message: 'Appareil inconnu : smartphone.' })
  })

  it('points a blocked pack at the weak battery first, then at the missing items', () => {
    expect(act(lowRadio(pack), 'action=valider').message).toMatch(/Commande : action=recharger&appareil=radio$/)
    expect(act(pack, 'action=valider').message).toMatch(/Commande : action=cocher&objet=tout$/)
  })
})

describe('applyCardAction: GO / NO-GO', () => {
  const stormy = actAll(withMission(calmRun(), { weather: { ...CALM_WEATHER, windKmh: 37, risk: 'critical' } }), TO_GO).run

  it('blocks the departure on critical weather and suggests postponing', () => {
    expect(stormy.mission.currentCard).toBe('go-no-go')
    expect(act(stormy, 'action=valider').message).toMatch(/Commande : action=reporter$/)
  })

  it('postpones the outing and ends the day at camp', () => {
    const result = act(stormy, 'action=reporter')

    expect(result).toMatchObject({ accepted: true, message: 'Sortie reportée : journée au camp.' })
    expect(result.run).toMatchObject({ phase: 'day-over', outcome: 'postponed' })
    expect(act(at('pack-check'), 'action=reporter').message).toBe('Pas maintenant : Vérification du paquetage.')
  })
})
