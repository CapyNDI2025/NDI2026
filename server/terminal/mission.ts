import { createInitialMissionState } from '../../src/features/namib-flow/defaults.ts'
import { evaluateGoNoGo, getMascotGuidance } from '../../src/features/namib-flow/logic.ts'
import type { NamibMissionState, RiskLevel } from '../../src/features/namib-flow/types.ts'
import { padVisible, paint, type Tone } from './ansi.ts'
import { banner, gauge, heading, indent, screen, wrap } from './layout.ts'
import { commandsFooter } from './menu.ts'

const MISSION_DAYS = 121
const RISK: Readonly<Record<RiskLevel, readonly [string, Tone]>> = {
  normal: ['normal', 'mint'],
  elevated: ['élevé', 'sun'],
  critical: ['critique', 'alert'],
}

function label(text: string): string {
  return paint(padVisible(text, 14), 'muted')
}

function conditions({ weather, gps }: NamibMissionState): readonly string[] {
  const [risk, tone] = RISK[weather.risk]
  return [
    `${label('Air / sol')}${weather.airTempC} °C / ${weather.groundTempC} °C    vent ${weather.windKmh} km/h    humidité ${weather.humidityPct} %`,
    `${label('Risque')}${paint(risk, tone)}    prévision ${weather.forecastSummary}`,
    `${label('Position')}${gps.latitude} ${gps.longitude}    cap ${gps.headingLabel}`,
    `${label('Repères')}${gps.waypointLabel} · héliport à ${gps.helipadDistanceKm} km`,
  ]
}

function camp({ campSystems, connectedDevices }: NamibMissionState): readonly string[] {
  const systems = campSystems.map((system) => {
    const mark = system.status === 'ok' ? paint('[✓]', 'mint') : paint('[!]', 'alert')
    return `${mark} ${padVisible(system.label, 20)}${system.detail}`
  })
  const devices = connectedDevices.map(
    (device) => `${padVisible(device.label, 20)}${gauge(device.batteryPct, 30, 'mint')} ${device.batteryPct} %`,
  )
  return [...systems, '', ...devices]
}

/** Verdict GO / NO-GO de la sortie, avec ses raisons. */
export function decisionLines(state: NamibMissionState): readonly string[] {
  const verdict = evaluateGoNoGo(state)
  if (verdict.decision === 'GO') return [paint('GO · départ autorisé', 'mint')]
  return [paint('NO-GO · départ suspendu', 'alert'), ...verdict.reasons.map((reason) => `- ${reason}`)]
}

/** Cockpit de Léa : la journée type de l'explorateur, calculée par la même logique que le site. */
export function missionScreen(site: string, nowIso: string): string {
  const state = createInitialMissionState(nowIso)
  const guidance = getMascotGuidance(state)
  return screen([
    banner('NAMIB FLOW', `Cockpit de Léa · Jour ${state.dayNumber}/${MISSION_DAYS}`),
    [''],
    indent([`${paint('[o_o] QrX16', 'mint')}  ${gauge((state.dayNumber / MISSION_DAYS) * 100, 40, 'dune')}`]),
    indent(wrap(`« ${guidance.message} »`, 74).map((line) => paint(line, 'sand'))),
    [''],
    [heading('Conditions du jour')],
    indent(conditions(state)),
    [''],
    [heading('Camp et appareils')],
    indent(camp(state)),
    [''],
    [heading('Décision de sortie')],
    indent(decisionLines(state)),
    commandsFooter(site),
  ])
}
