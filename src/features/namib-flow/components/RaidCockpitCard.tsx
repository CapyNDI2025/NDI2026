import { Navigation } from 'lucide-react'
import { EXPEDITION_PROFILES } from '../defaults.ts'
import type { EvacuationDestination, NamibMissionState } from '../types.ts'
import shared from '../shared.module.css'
import { SlideToConfirm } from './SlideToConfirm.tsx'

interface RaidCockpitCardProps {
  readonly state: NamibMissionState
  readonly onAdvanceRaid: () => void
  readonly onTriggerEvacuation: (destination: EvacuationDestination) => void
}

/** Card 6: ultra-clean active raid navigation dashboard with slide-to-evacuate QrX16 recall. */
export function RaidCockpitCard({ state, onAdvanceRaid, onTriggerEvacuation }: RaidCockpitCardProps) {
  const profile = EXPEDITION_PROFILES[state.expeditionProfile]

  return (
    <section className={shared.card} aria-label="Cockpit de navigation raid">
      <h2 className={shared.cardTitle}>6. Cockpit actif — {profile.label}</h2>

      <div className={shared.gridTwo}>
        <div className={`${shared.card} ${shared.pillInfo}`}>
          <small>Cap & Repère</small>
          <strong>
            <Navigation size={15} aria-hidden="true" /> {state.gps.headingLabel}
          </strong>
          <small>{state.gps.waypointLabel}</small>
        </div>
        <div className={shared.card}>
          <small>Distances</small>
          <strong>Camp : {state.gps.campDistanceKm} km</strong>
          <small>Hélisurface : {state.gps.helipadDistanceKm} km</small>
        </div>
      </div>

      <div className={shared.card}>
        <strong>Météo temps réel & prévision</strong>
        <span>
          Air {state.weather.airTempC} °C · Sol +{state.weather.groundTempC} °C · Vent {state.weather.windKmh} km/h
        </span>
        <small>{state.weather.forecastSummary}</small>
      </div>

      <button type="button" className={`${shared.button} ${shared.btnSecondary}`} onClick={onAdvanceRaid}>
        SIMULER PROGRESSION (+25 % · {state.raidProgressPct} %)
      </button>

      {state.evacuation.active ? (
        <div className={`${shared.card} ${shared.tileAnomaly}`} role="alert">
          <strong>Évacuation QrX16 engagée</strong>
          <span>
            Rappel autonome en cours vers {state.evacuation.destination === 'camp' ? 'le Camp de base' : 'l’Hélisurface'}.
          </span>
        </div>
      ) : (
        <div className={shared.stack}>
          <SlideToConfirm
            label="Urgence : glisser pour rappel QrX16 (Camp)"
            confirmedLabel="Rappel QrX16 vers camp déclenché"
            tone="danger"
            onConfirm={() => onTriggerEvacuation('camp')}
          />
          <SlideToConfirm
            label="Urgence : glisser pour évacuation Hélisurface"
            confirmedLabel="Évacuation vers hélisurface déclenchée"
            tone="warning"
            onConfirm={() => onTriggerEvacuation('helipad')}
          />
        </div>
      )}
    </section>
  )
}
