import { EXPEDITION_PROFILES } from '../../src/features/namib-flow/defaults.ts'
import { evaluateGoNoGo } from '../../src/features/namib-flow/logic.ts'
import type { CardId, NamibMissionState, RiskLevel } from '../../src/features/namib-flow/types.ts'
import { FATIGUE_LABELS, HYDRATION_LABELS } from '../game/labels.ts'
import { rank, score } from '../game/score.ts'
import type { ActiveIncident, Outcome, RunState } from '../game/types.ts'
import { padVisible, paint, type Tone } from './ansi.ts'
import { gauge, heading, indent, wrap } from './layout.ts'
import { incidentSummary, stepTitle } from './progress.ts'

const TEXT = 72
const RISK: Readonly<Record<RiskLevel, readonly [string, Tone]>> = {
  normal: ['normal', 'mint'],
  elevated: ['élevé', 'sun'],
  critical: ['critique', 'alert'],
}
const OUTCOMES: Readonly<Record<Outcome, readonly [string, Tone]>> = {
  none: ['Journée au camp.', 'sand'],
  success: ['Sortie réussie !', 'mint'],
  postponed: ['Sortie reportée : journée au camp, en sécurité.', 'sun'],
  evacuated: ['Évacuation : la sortie est perdue.', 'alert'],
  rescued: ['Récupéré par l’hélicoptère du QG : sortie terminée sans gain.', 'sun'],
}

function label(text: string): string {
  return paint(padVisible(text, 14), 'muted')
}

function mark(ok: boolean): string {
  return ok ? paint('[✓]', 'mint') : paint('[!]', 'alert')
}

/** Météo du jour (la prévision sur sa propre ligne, pour tenir dans les 80 colonnes). */
function conditions({ weather }: NamibMissionState): readonly string[] {
  const [risk, tone] = RISK[weather.risk]
  return [
    `${label('Air / sol')}${weather.airTempC} °C / ${weather.groundTempC} °C    vent ${weather.windKmh} km/h`,
    `${label('Risque')}${paint(risk, tone)}`,
    `${label('Prévision')}${weather.forecastSummary}`,
  ]
}

function campSystems({ campSystems: systems }: NamibMissionState): readonly string[] {
  return systems.map((system) => `${mark(system.status === 'ok')} ${padVisible(system.label, 20)}${system.detail}`)
}

function devices({ connectedDevices }: NamibMissionState): readonly string[] {
  return connectedDevices.map((device) => {
    const tone = device.batteryPct < 25 || device.status === 'anomaly' ? 'alert' : 'mint'
    return `${padVisible(device.label, 20)}${gauge(device.batteryPct, 30, tone)} ${device.batteryPct} %`
  })
}

function pack(mission: NamibMissionState): readonly string[] {
  const { waterLiters, foodRations, energyWh } = mission.requirements
  const items = mission.physicalItems.map((item) => `${item.checked ? paint('[✓]', 'mint') : paint('[ ]', 'muted')} ${item.label}`)
  return [...items, '', ...devices(mission), '', paint(`Besoins : ${waterLiters} L d’eau · ${foodRations} ration(s) · ${energyWh} Wh`, 'muted')]
}

function health(run: RunState): readonly string[] {
  const { fatigue, hydration } = run.condition
  const measured = `${label('Mesure QrX16')}${FATIGUE_LABELS[fatigue]}, hydratation ${HYDRATION_LABELS[hydration]}`
  const { health: declared } = run.mission
  const said = `${label('Déclaré')}${FATIGUE_LABELS[declared.fatigue]}, hydratation ${HYDRATION_LABELS[declared.hydration]}`
  return [measured, ...(declared.confirmed ? [said] : []), '', ...conditions(run.mission)]
}

function profiles({ expeditionProfile }: NamibMissionState): readonly string[] {
  return Object.values(EXPEDITION_PROFILES).map((profile) => {
    const chosen = profile.id === expeditionProfile
    const line = `${chosen ? '▸' : ' '} ${padVisible(profile.label, 26)}${profile.durationLabel}`
    return chosen ? paint(line, 'sun') : line
  })
}

function goNoGo(mission: NamibMissionState): readonly string[] {
  const verdict = evaluateGoNoGo(mission)
  const head = verdict.decision === 'GO' ? paint('GO · départ autorisé', 'mint') : paint('NO-GO · départ suspendu', 'alert')
  return [...conditions(mission), '', head, ...verdict.reasons.flatMap((reason) => wrap(`- ${reason}`, TEXT))]
}

const CARD_BLOCKS: Readonly<Record<CardId, (run: RunState) => readonly string[]>> = {
  'health-check': health,
  'camp-maintenance': (run) => [...campSystems(run.mission), '', ...conditions(run.mission)],
  'expedition-select': (run) => [...profiles(run.mission), '', ...conditions(run.mission)],
  'pack-check': (run) => pack(run.mission),
  'go-no-go': (run) => goNoGo(run.mission),
  'raid-cockpit': () => [],
}

/** Imprévu sans alerte du site : recharger l'appareil en cause, ou répondre à QrX16. */
function silentIncident(run: RunState, incident: ActiveIncident): string {
  const device = run.mission.connectedDevices.find((candidate) => candidate.id === incident.device)
  if (device === undefined) return 'QrX16 ne te sent plus bouger : réponds-lui.'
  return `${device.label} à ${device.batteryPct} % : recharge-la.`
}

/** Réponse attendue à l'imprévu, avec les consignes de l'alerte du site quand il y en a. */
function incidentLines(run: RunState, incident: ActiveIncident): readonly string[] {
  const head = paint(`Imprévu : ${incidentSummary(incident)}`, 'alert')
  const alert = run.mission.activeAlert
  const details = alert
    ? [alert.summary, ...alert.actions.map((action) => `- ${action}`)]
    : [silentIncident(run, incident)]
  return [head, ...details.flatMap((line) => wrap(line, TEXT))]
}

function outing(run: RunState): readonly string[] {
  const progress = `${label('Progression')}${gauge(run.mission.raidProgressPct, 30, 'dune')} ${run.mission.raidProgressPct} %`
  return [progress, ...(run.incident === null ? [] : ['', ...incidentLines(run, run.incident)])]
}

function dayOver(run: RunState): readonly string[] {
  const [text, tone] = OUTCOMES[run.outcome]
  const find = run.outcome === 'success' ? run.stats.discoveries.at(-1) : undefined
  const tomorrow = run.day + (run.mission.expeditionProfile === 'raid-4d' && run.outcome !== 'postponed' ? 4 : 1)
  const next = tomorrow > run.totalDays ? 'Demain : fin de la mission.' : `Demain : jour ${tomorrow}/${run.totalDays}.`
  return [paint(text, tone), ...(find === undefined ? [] : [`Découverte du jour : ${find}`]), paint(next, 'muted')]
}

/** Bilan complet de la mission : jours, sorties, découvertes, imprévus, évacuations, score et rang. */
function missionOver(run: RunState): readonly string[] {
  const { stats } = run
  const points = score(stats)
  return [
    paint('Mission accomplie ! Bravo, l’expédition est terminée.', 'mint'),
    '',
    `${label('Jours vécus')}${stats.daysLived}`,
    `${label('Sorties')}${stats.outingsDone} réussie(s)`,
    ...wrap(stats.discoveries.join(', ') || 'aucune', TEXT - 14).map((line, i) => `${i === 0 ? label('Découvertes') : ' '.repeat(14)}${line}`),
    `${label('Imprévus')}${stats.incidentsHandled} maîtrisé(s)`,
    `${label('Évacuations')}${stats.evacuations}`,
    `${label('Score')}${points}`,
    `${label('Rang')}${paint(rank(points), 'sun')}`,
  ]
}

/** Bloc d'état de la phase en cours, sous son titre. */
export function phaseLines(run: RunState): readonly string[] {
  const title = run.phase === 'day-over' ? 'Bilan de la journée' : stepTitle(run)
  const lines = {
    cards: () => CARD_BLOCKS[run.mission.currentCard](run),
    outing: () => outing(run),
    'day-over': () => dayOver(run),
    'mission-over': () => missionOver(run),
  }[run.phase]()
  return [heading(title), ...indent(lines)]
}
