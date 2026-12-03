import { useState } from 'react'
import { Activity, Compass, Sun } from 'lucide-react'
import { CARD_ORDER } from '../defaults.ts'
import type { NamibMissionState } from '../types.ts'
import shared from '../shared.module.css'
import chrome from './Chrome.module.css'

type DetailPanel = 'weather' | 'gps' | 'hq' | null

interface CockpitHeaderProps {
  readonly state: NamibMissionState
}

/** Permanent top cockpit bar showing daily lesson progress and 3 clickable status pills. */
export function CockpitHeader({ state }: CockpitHeaderProps) {
  const [openPanel, setOpenPanel] = useState<DetailPanel>(null)
  const stepIndex = CARD_ORDER.indexOf(state.currentCard) + 1
  const toggle = (panel: Exclude<DetailPanel, null>): void => setOpenPanel((p) => (p === panel ? null : panel))

  const weatherClass =
    state.weather.risk === 'critical' ? shared.pillCritical : state.weather.risk === 'elevated' ? shared.pillWarn : shared.pillOk
  const lifeClass =
    state.vigilance === 'critical' ? shared.pillCritical : state.vigilance === 'fatigue' ? shared.pillWarn : shared.pillOk
  const lifeLabel = state.vigilance === 'critical' ? 'CRITIQUE' : state.vigilance === 'fatigue' ? 'FATIGUE' : 'OK'

  return (
    <header className={chrome.header}>
      <div className={chrome.topRow}>
        <span className={chrome.dayBadge}>J{state.dayNumber}/121</span>
        <progress className={chrome.progress} value={stepIndex} max={CARD_ORDER.length} aria-label="Progression de la séquence du jour" />
        <span className={chrome.dayBadge}>{stepIndex}/{CARD_ORDER.length}</span>
      </div>

      <div className={chrome.pillsRow}>
        <button type="button" className={`${shared.pillButton} ${weatherClass}`} aria-expanded={openPanel === 'weather'} onClick={() => toggle('weather')}>
          <Sun size={14} aria-hidden="true" />
          <span>Météo {state.weather.airTempC}°C</span>
        </button>
        <button type="button" className={`${shared.pillButton} ${shared.pillInfo}`} aria-expanded={openPanel === 'gps'} onClick={() => toggle('gps')}>
          <Compass size={14} aria-hidden="true" />
          <span>GPS {state.gps.headingLabel}</span>
        </button>
        <button type="button" className={`${shared.pillButton} ${lifeClass}`} aria-expanded={openPanel === 'hq'} onClick={() => toggle('hq')}>
          <Activity size={14} aria-hidden="true" />
          <span>QG · {lifeLabel}</span>
        </button>
      </div>

      {openPanel === 'weather' && (
        <section className={chrome.detailBox} aria-label="Détail météo">
          <strong>Air {state.weather.airTempC} °C · Sol +{state.weather.groundTempC} °C</strong>
          <span>Vent {state.weather.windKmh} km/h · Hygrométrie {state.weather.humidityPct} %</span>
          <span>{state.weather.forecastSummary}</span>
        </section>
      )}

      {openPanel === 'gps' && (
        <section className={chrome.detailBox} aria-label="Détail GPS">
          <strong>{state.gps.latitude}, {state.gps.longitude} · Cap {state.gps.headingLabel}</strong>
          <span>Camp : {state.gps.campDistanceKm} km · Hélisurface : {state.gps.helipadDistanceKm} km</span>
          <span>Repère : {state.gps.waypointLabel}</span>
        </section>
      )}

      {openPanel === 'hq' && (
        <section className={chrome.detailBox} aria-label="Détail QG Star Command">
          <strong>Star Command · Vigilance {lifeLabel}</strong>
          <span>Réaction mesurée : {state.lastReactionMs} ms</span>
          <a href="/hq" target="_blank" rel="noopener noreferrer" className={chrome.hqLink}>
            Ouvrir vue QG (/hq)
          </a>
        </section>
      )}
    </header>
  )
}
