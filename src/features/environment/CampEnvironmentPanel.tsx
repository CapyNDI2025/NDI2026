import { useId, useState } from 'react'
import { Bot, ChevronDown, CloudLightning, Moon, Siren, Sun } from 'lucide-react'
import { useComfortMode } from '../comfort/useComfortMode.ts'
import type { NamibPulseState } from '../namib-pulse/types.ts'
import pulse from '../namib-pulse/pulse.module.css'
import { assessHeatRisk, type HeatRiskLevel } from './heat-risk.ts'
import { describeReturn, planReturnToCamp, roverBattery } from './return-route.ts'
import { campForecast, describeStorm, nextStorm, weatherAt, type CampWeather } from './weather.ts'
import styles from './environment.module.css'

interface CampEnvironmentPanelProps {
  readonly state: NamibPulseState
  /** CH2019 has spotted a snake around the camp. */
  readonly onSnakeDetected: () => void
}

const RISK_LABEL: Record<HeatRiskLevel, string> = { vigilance: 'Vigilance', danger: 'Danger', reporter: 'Reporter la sortie' }

function skyLabel({ storm, isDay }: CampWeather): string {
  if (storm) return 'orage'
  return isDay ? 'jour' : 'nuit'
}

function SkyIcon({ weather }: { readonly weather: CampWeather }) {
  if (weather.storm) return <CloudLightning size={18} aria-hidden="true" />
  return weather.isDay ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />
}

/** « Environnement du camp »: weather now and ahead, heat stroke risk, CH2019 and storm alerts, QrX16 return. */
export function CampEnvironmentPanel({ state, onSnakeDetected }: CampEnvironmentPanelProps) {
  const comfort = useComfortMode()
  const [showRoute, setShowRoute] = useState(false)
  const id = useId()
  const at = Date.parse(state.updatedAt)
  const now = weatherAt(at, state.dayNumber)
  const risk = assessHeatRisk(now, state.watch)
  const storm = nextStorm(at, state.dayNumber)
  const route = planReturnToCamp(state.stats.distanceKm, roverBattery(state.connectedGear))
  const snake = state.envHazard === 'snake'

  return (
    <details className={styles.panel} data-calm={comfort.enabled || undefined}>
      <summary className={styles.summary}>
        <span className={styles.summaryTitle}>Environnement du camp</span>
        <span className={`${styles.badge} ${styles[risk.level]}`}>
          {now.airC} °C · {RISK_LABEL[risk.level]}
        </span>
        <ChevronDown className={styles.chevron} size={18} aria-hidden="true" />
      </summary>

      <div className={styles.body}>
        <dl className={styles.now} aria-label="Météo du camp maintenant">
          <div><dt>Sol</dt><dd>{now.groundC} °C</dd></div>
          <div><dt>Air (station)</dt><dd>{now.airC} °C</dd></div>
          <div><dt>Hygrométrie</dt><dd>{now.humidityPct} %</dd></div>
          <div><dt>Vent</dt><dd>{now.windKmh} km/h</dd></div>
          <div><dt>Heure Namibie</dt><dd>{now.hour} h · {skyLabel(now)}</dd></div>
        </dl>

        <h3 className={styles.heading} id={`${id}-forecast`}>Prévision sur 12 h</h3>
        <ol className={styles.forecast} aria-labelledby={`${id}-forecast`}>
          {campForecast(at, state.dayNumber).map((slot) => (
            <li key={slot.at} className={`${styles.slot} ${slot.storm ? styles.slotStorm : ''}`}>
              <span>{slot.hour} h</span>
              <SkyIcon weather={slot} />
              <strong>{slot.airC}°</strong>
              <span className={pulse.srOnly}>{skyLabel(slot)}, vent {slot.windKmh} km/h</span>
            </li>
          ))}
        </ol>

        <section className={`${styles.risk} ${styles[risk.level]}`} aria-labelledby={`${id}-risk`}>
          <h3 className={styles.heading} id={`${id}-risk`}>Risque de coup de chaleur</h3>
          <p className={styles.headline} aria-live="polite">{risk.headline}</p>
          <p className={styles.text}>{risk.advice}</p>
          <p className={styles.text}>Facteurs : {risk.reasons.length > 0 ? risk.reasons.join(', ') : 'aucun'}.</p>
        </section>

        <section className={styles.block} aria-labelledby={`${id}-alerts`}>
          <h3 className={styles.heading} id={`${id}-alerts`}>Alertes du camp</h3>
          <p className={`${styles.text} ${storm ? styles.alertLine : ''}`}>{describeStorm(storm)}</p>
          <p className={`${styles.text} ${styles.alertLine}`} aria-live="assertive">
            {snake ? 'CH2019 : serpent détecté près du camp. Alerte vibrante et sonore sur la montre, QG prévenu.' : ''}
          </p>
          <button type="button" className={`${pulse.btn} ${styles.action}`} onClick={onSnakeDetected}>
            <Siren size={18} aria-hidden="true" /> Simuler une détection
          </button>
          <p className={styles.hint}>Robot de garde CH2019 : ronde autour du camp.</p>
        </section>

        <section className={styles.block} aria-labelledby={`${id}-qrx16`}>
          <h3 className={styles.heading} id={`${id}-qrx16`}>Robot-mule QrX16</h3>
          <button
            type="button"
            className={`${pulse.btn} ${styles.action}`}
            aria-expanded={showRoute}
            aria-controls={`${id}-route`}
            onClick={() => setShowRoute((open) => !open)}
          >
            <Bot size={18} aria-hidden="true" /> Retour au camp
          </button>
          <p className={styles.text} id={`${id}-route`} hidden={!showRoute}>
            {describeReturn(route)}
          </p>
        </section>
      </div>
    </details>
  )
}
