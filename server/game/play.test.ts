// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { ExpeditionRole } from '../../src/features/account-lifecycle/types.ts'
import {
  act, actAll, autoplay, CALM_WEATHER, calmRun, clumsy, type Driver, firstHint, GAME_NOW, outingRun, preferRaid, rescued,
  stable, startRun, withMission,
} from '../testing/game-rules.ts'
import { applyGameAction, availableActions, parseGameAction, parseHqAction } from './play.ts'
import type { RunState } from './types.ts'

function parse(form: string): ReturnType<typeof parseGameAction> {
  return parseGameAction(new URLSearchParams(form))
}

function forms(run: RunState): readonly string[] {
  return availableActions(run).map((hint) => hint.form)
}

function where(run: RunState): string {
  return `jour ${run.day}/${run.totalDays} · ${run.phase} · ${run.mission.currentCard}`
}

/** Ce qui fait avancer la partie : tout sauf le journal, les horodatages, les identifiants, le bandeau et le GPS. */
function progressKey(run: RunState): string {
  const { mission } = run
  const activeAlert = mission.activeAlert?.type ?? null
  return JSON.stringify({ ...run, mission: { ...mission, events: [], updatedAt: '', feedback: null, gps: null, activeAlert } })
}

/** Chaque commande proposée, jouée seule sur le même état, est acceptée. */
function expectEveryHintAccepted(run: RunState): void {
  const hints = forms(run)
  expect({ at: where(run), empty: hints.length === 0 }).toMatchObject({ empty: false })
  for (const form of hints) {
    const { accepted, message } = act(run, form)
    expect({ at: where(run), form, message, accepted }).toMatchObject({ accepted: true })
  }
}

describe('parseGameAction', () => {
  it.each([
    ['action=valider', { kind: 'valider' }],
    ['action=reporter', { kind: 'reporter' }],
    ['action=avancer', { kind: 'avancer' }],
    ['action=acquitter', { kind: 'acquitter' }],
    ['action=vivant', { kind: 'vivant' }],
    ['action=dormir', { kind: 'dormir' }],
    ['action=recommencer', { kind: 'recommencer' }],
    ['action=sante&fatigue=frais&hydratation=bonne', { kind: 'sante', fatigue: 'fresh', hydration: 'good' }],
    ['action=sante&fatigue=fatigue&hydratation=moyenne', { kind: 'sante', fatigue: 'tired', hydration: 'moderate' }],
    ['action=sante&fatigue=epuise&hydratation=faible', { kind: 'sante', fatigue: 'exhausted', hydration: 'low' }],
    ['action=reparer&systeme=solar', { kind: 'reparer', system: 'solar' }],
    ['action=sortie&profil=reco', { kind: 'sortie', profile: 'recon-3h' }],
    ['action=sortie&profil=raid', { kind: 'sortie', profile: 'raid-4d' }],
    ['action=cocher&objet=eau', { kind: 'cocher', item: 'water' }],
    ['action=cocher&objet=vivres', { kind: 'cocher', item: 'food' }],
    ['action=cocher&objet=connectique', { kind: 'cocher', item: 'connectors' }],
    ['action=cocher&objet=secours', { kind: 'cocher', item: 'first-aid' }],
    ['action=cocher&objet=tout', { kind: 'cocher', item: 'tout' }],
    ['action=recharger&appareil=smartphone', { kind: 'recharger', device: 'smartphone' }],
    ['action=recharger&appareil=qrx16', { kind: 'recharger', device: 'qrx16' }],
    ['action=evacuer&vers=camp', { kind: 'evacuer', to: 'camp' }],
    ['action=evacuer&vers=heliport', { kind: 'evacuer', to: 'helipad' }],
  ])('reads %s', (form, action) => {
    expect(parse(form)).toEqual(action)
  })

  it.each([
    ['action=reparer', 'systeme='],
    ['action=reparer&systeme=%20%20', 'systeme='],
    ['action=reparer&systeme=lune', 'systeme=solar (ou wind, qrx16, ch2019)'],
    ['action=reparer&systeme=constructor', 'systeme='],
    ['action=sante&fatigue=frais', 'hydratation='],
    ['action=sante&hydratation=bonne', 'fatigue='],
    ['action=sante&fatigue=reveille&hydratation=bonne', 'fatigue='],
    ['action=sortie', 'profil=reco|raid'],
    ['action=sortie&profil=constructor', 'profil=reco|raid'],
    ['action=cocher&objet=tente', 'objet='],
    ['action=recharger&appareil=lampe', 'appareil='],
    ['action=evacuer&vers=lune', 'vers=camp|heliport'],
    ['action=constructor', 'action=valider'],
    ['action=__proto__', 'action=valider'],
    ['action=voler', 'action=valider'],
    ['', 'action=valider'],
  ])('answers %s with an example of the right command', (form, example) => {
    expect(parse(form)).toEqual({ error: expect.stringContaining(example) })
  })

  it('cleans and trims the system name before checking it against the camp', () => {
    expect(parse(`action=reparer&systeme=${encodeURIComponent('  so\u0007lar  ')}`)).toEqual({ kind: 'reparer', system: 'solar' })
    expect(parse(`action=reparer&systeme=${encodeURIComponent('\u001b[31msolar')}`)).toEqual({ error: expect.stringContaining('systeme=') })
    for (const system of ['solar', 'wind', 'qrx16', 'ch2019']) expect(parse(`action=reparer&systeme=${system}`)).toEqual({ kind: 'reparer', system })
  })
})

describe('parseHqAction', () => {
  it('reads an intervention and the adventurer number', () => {
    expect(parseHqAction(new URLSearchParams('action=ravitailler&aventurier=12'))).toEqual({ action: 'ravitailler', number: '12' })
    expect(parseHqAction(new URLSearchParams('action=helico&aventurier=3'))).toEqual({ action: 'helico', number: '3' })
  })

  it.each(['action=bombarder&aventurier=1', 'action=constructor&aventurier=1', 'action=helico', 'action=helico&aventurier=abc', 'action=helico&aventurier=12345'])(
    'refuses %s',
    (form) => {
      expect(parseHqAction(new URLSearchParams(form))).toEqual({ error: 'action=ravitailler&aventurier=1 (ou action=helico)' })
    },
  )
})

describe('applyGameAction', () => {
  const over = { ...startRun(), day: 7, phase: 'mission-over' } as const

  it('refuses everything but a restart once the mission is over', () => {
    expect(act(over, 'action=avancer')).toEqual({ run: over, accepted: false, message: 'Mission accomplie : la partie est finie. Commande : action=recommencer' })
    expect(act(over, 'action=recommencer')).toMatchObject({ accepted: true, message: 'Nouvelle partie : jour 1/7.', run: { day: 1, phase: 'cards' } })
  })

  it('restarts from any phase', () => {
    expect(act(outingRun('medic', 'raid-4d', []), 'action=recommencer').run).toMatchObject({ day: 1, phase: 'cards', role: 'medic' })
  })

  it('only lets the adventurer sleep in the evening', () => {
    const evening = { ...startRun(), phase: 'day-over', outcome: 'postponed' } as const
    const last = { ...evening, day: 7 }

    expect(act(evening, 'action=valider')).toMatchObject({ accepted: false, message: 'Journée terminée. Commande : action=dormir' })
    expect(act(evening, 'action=dormir')).toMatchObject({ accepted: true, message: 'Jour 2/7 : debout !' })
    expect(act(last, 'action=dormir')).toMatchObject({ accepted: true, message: 'Mission accomplie ! Voici ton bilan.' })
  })

  it('sends morning and outing actions to their own rules', () => {
    expect(applyGameAction(startRun(), { kind: 'valider' }, GAME_NOW).run.mission.currentCard).toBe('camp-maintenance')
    expect(applyGameAction(outingRun('medic', 'recon-3h', []), { kind: 'avancer' }, GAME_NOW).run.mission.raidProgressPct).toBe(45)
  })
})

describe('availableActions', () => {
  it('offers the measured health report first, then the validation', () => {
    const tired = { ...startRun(), condition: { fatigue: 'exhausted', hydration: 'low' } } as const

    expect(forms(tired)).toEqual(['action=sante&fatigue=epuise&hydratation=faible', 'action=valider'])
    expect(forms(act(tired, forms(tired)[0] ?? '').run)).toEqual(['action=valider'])
  })

  it('offers one repair per anomaly and the validation only once the camp is fixed', () => {
    const broken = withMission(startRun(), {
      currentCard: 'camp-maintenance',
      campSystems: startRun().mission.campSystems.map((system) => ({ ...system, status: system.id === 'qrx16' ? 'ok' : 'anomaly' })),
    })

    expect(forms(broken)).toEqual(['action=reparer&systeme=solar', 'action=reparer&systeme=wind', 'action=reparer&systeme=ch2019'])
    expect(forms(actAll(broken, forms(broken)).run)).toEqual(['action=valider'])
  })

  it('validates the current profile first and offers the other one', () => {
    const choice = withMission(startRun(), { currentCard: 'expedition-select' })

    expect(forms(choice)).toEqual(['action=valider', 'action=sortie&profil=raid'])
    expect(forms(act(choice, 'action=sortie&profil=raid').run)).toEqual(['action=valider', 'action=sortie&profil=reco'])
  })

  it('checks the pack and recharges weak devices before validating it', () => {
    const devices = startRun().mission.connectedDevices.map((device) => (device.id === 'qrx16' ? { ...device, batteryPct: 20 } : device))
    const pack = withMission(startRun(), { currentCard: 'pack-check', connectedDevices: devices })

    expect(forms(pack)).toEqual(['action=cocher&objet=tout', 'action=recharger&appareil=qrx16'])
    expect(forms(actAll(pack, forms(pack)).run)).toEqual(['action=valider'])
  })

  it('offers GO only when the departure is allowed', () => {
    const go = withMission(calmRun(), { currentCard: 'go-no-go', physicalItems: startRun('logistician').mission.physicalItems.map((item) => ({ ...item, checked: true })) })
    const noGo = withMission(go, { weather: { ...CALM_WEATHER, airTempC: 46, risk: 'critical' } })

    expect(forms(go)).toEqual(['action=valider', 'action=reporter'])
    expect(forms(noGo)).toEqual(['action=reporter'])
  })

  it('only offers to acknowledge an alert during the morning', () => {
    const alerted = withMission(startRun(), { activeAlert: act(outingRun('medic', 'raid-4d', [{ atPct: 45, type: 'snake' }]), 'action=avancer').run.mission.activeAlert })

    expect(forms(alerted)).toEqual(['action=acquitter'])
  })

  it('offers to advance or evacuate during an outing, and the reply first during an incident', () => {
    const outing = outingRun('medic', 'raid-4d', [{ atPct: 45, type: 'deadman' }])

    expect(availableActions(outing)).toEqual([
      { label: 'Avancer (20 %)', form: 'action=avancer' },
      { label: 'Évacuer vers le camp', form: 'action=evacuer&vers=camp' },
    ])
    expect(forms(act(outing, 'action=avancer').run)).toEqual(['action=vivant', 'action=evacuer&vers=camp', 'action=evacuer&vers=heliport'])
  })

  it('offers to sleep in the evening and to start over at the end', () => {
    expect(forms({ ...startRun(), phase: 'day-over' })).toEqual(['action=dormir'])
    expect(forms({ ...startRun(), phase: 'mission-over' })).toEqual(['action=recommencer'])
  })
})

const ROLES: readonly ExpeditionRole[] = ['explorer', 'medic', 'logistician', 'scientist']
const DRIVERS: Readonly<Record<string, Driver>> = { firstHint, preferRaid, clumsy, rescued }
const GAMES = ROLES.flatMap((role) => [1, 3, 7, 30].flatMap((days) => Object.keys(DRIVERS).map((driver) => [role, days, driver] as const)))

function playGame(role: ExpeditionRole, days: number, driver: string): readonly RunState[] {
  return autoplay(startRun(role, days, `acc-${role}-${days}`), DRIVERS[driver] ?? firstHint)
}

describe('availableActions: every reachable state', () => {
  it.each(GAMES)('%s, %d day(s), %s: every hint is accepted, every move makes progress and the mission ends', (role, days, driver) => {
    const states = playGame(role, days, driver)
    const keys = states.map(progressKey)

    for (const run of states) expectEveryHintAccepted(run)
    expect(new Set(keys).size).toBe(keys.length)
    expect(Math.max(...states.map((run) => run.stats.daysLived))).toBeLessThanOrEqual(days)
    expect(states.at(-1)).toMatchObject({ phase: 'mission-over', day: days, stats: { daysLived: days } })
  })

  it('jumps one day at a time, four after a raid, and never past the last day', () => {
    const states = playGame('scientist', 30, 'preferRaid')
    const mornings = states.filter((run, index) => index > 0 && run.phase === 'cards' && run.day !== states[index - 1]?.day)
    const jumps = mornings.map((run, index) => run.day - (mornings[index - 1]?.day ?? 1))

    expect(new Set(jumps)).toEqual(new Set([1, 4]))
    expect(states.at(-1)).toMatchObject({ phase: 'mission-over', day: 30 })
    expect(Math.max(...states.map((run) => run.day))).toBe(30)
  })

  it('evacuates the clumsy adventurer and lets the HQ helicopter rescue the careful one', () => {
    const clumsyEnd = playGame('explorer', 30, 'clumsy').at(-1)
    const rescuedOutcomes = playGame('explorer', 30, 'rescued').map((run) => run.outcome)

    expect(clumsyEnd?.stats.evacuations).toBeGreaterThan(0)
    expect(clumsyEnd?.stats.incidentsHandled).toBe(0)
    expect(rescuedOutcomes).toContain('rescued')
  })

  it('plays the same game twice for the same account', () => {
    expect(playGame('medic', 7, 'preferRaid').map(stable)).toEqual(playGame('medic', 7, 'preferRaid').map(stable))
  })
})
