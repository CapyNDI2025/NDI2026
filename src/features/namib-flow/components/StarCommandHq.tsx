import { CARD_ORDER, CARD_TITLES, EXPEDITION_PROFILES } from '../defaults.ts'
import { evaluateGoNoGo } from '../logic.ts'
import type { NamibMissionState, VigilanceLevel } from '../types.ts'
import { useNamibMission, type NamibMissionActions } from '../useNamibMission.ts'
import shared from '../shared.module.css'
import styles from './StarCommandHq.module.css'

const VIGILANCE_LABELS: Readonly<Record<VigilanceLevel, string>> = {
  normal: 'NORMAL',
  fatigue: 'FATIGUE',
  critical: 'CRITIQUE',
}

const VIGILANCE_PILLS: Readonly<Record<VigilanceLevel, string>> = {
  normal: `${shared.pillOk}`,
  fatigue: `${shared.pillWarn}`,
  critical: `${shared.pillCritical}`,
}

function lifeStatus(state: NamibMissionState): string {
  if (state.deadMan.sosDispatched) {
    return 'SOS transmis au QG (aucune réponse)'
  }
  if (state.deadMan.active) {
    return `Dead Man's Switch actif : ${state.deadMan.secondsRemaining} s`
  }
  return state.evacuation.active ? 'Évacuation QrX16 en cours' : 'Aucune alerte vie'
}

function Simulator({ actions }: { readonly actions: NamibMissionActions }) {
  return (
    <section className={shared.card} aria-label="Simulateur d’événements">
      <h2 className={shared.cardTitle}>Simulateur d’événements</h2>
      <div className={styles.sim}>
        <button type="button" className={`${shared.button} ${shared.btnDanger} ${styles.fit}`} onClick={() => actions.injectAlert('snake')}>
          Alerte Serpent (CH2019)
        </button>
        <button type="button" className={`${shared.button} ${shared.btnWarning} ${styles.fit}`} onClick={() => actions.injectAlert('storm')}>
          Orage imminent
        </button>
        <button type="button" className={`${shared.button} ${shared.btnWarning} ${styles.fit}`} onClick={() => actions.injectAlert('heatstroke')}>
          Coup de chaleur
        </button>
        <button type="button" className={`${shared.button} ${shared.btnSecondary} ${styles.fit}`} onClick={() => actions.injectBattery('radio')}>
          Batterie critique radio
        </button>
        <button type="button" className={`${shared.button} ${shared.btnSecondary} ${styles.fit}`} onClick={() => actions.injectBattery('qrx16')}>
          Batterie critique QrX16
        </button>
        <button type="button" className={`${shared.button} ${shared.btnDanger} ${styles.fit}`} onClick={actions.simulateImmobility}>
          Immobilisation (15 s)
        </button>
      </div>
    </section>
  )
}

/** Desktop Star Command view, synchronised live with the explorer phone. */
export function StarCommandHq() {
  const { state, actions } = useNamibMission({ audible: false })
  const step = CARD_ORDER.indexOf(state.currentCard) + 1
  const verdict = evaluateGoNoGo(state)

  return (
    <main className={styles.page}>
      <header className={styles.top}>
        <h1 className={shared.cardTitle}>Star Command — Suivi en direct</h1>
        <div className={styles.topActions}>
          <span className={`${shared.badge} ${shared.pillOk}`}>Liaison temps réel active</span>
          <a href="/voyage" target="_blank" rel="noopener noreferrer" className={styles.link}>
            Ouvrir la vue explorateur
          </a>
          <button type="button" className={`${shared.button} ${shared.btnSecondary} ${styles.fit}`} onClick={actions.reset}>
            Réinitialiser la démo
          </button>
        </div>
      </header>

      <div className={styles.grid}>
        <section className={shared.card} aria-label="Vigilance et vie">
          <h2 className={shared.cardTitle}>Vigilance explorateur</h2>
          <span className={`${shared.badge} ${VIGILANCE_PILLS[state.vigilance]}`}>{VIGILANCE_LABELS[state.vigilance]}</span>
          <span>Temps de réaction : {state.lastReactionMs} ms</span>
          <strong>{lifeStatus(state)}</strong>
        </section>

        <section className={shared.card} aria-label="Progression de mission">
          <h2 className={shared.cardTitle}>Progression</h2>
          <strong>Étape {step}/{CARD_ORDER.length} · {CARD_TITLES[state.currentCard]}</strong>
          <span>Profil : {EXPEDITION_PROFILES[state.expeditionProfile].label}</span>
          <span>Décision de départ : {verdict.decision === 'GO' ? 'GO' : 'NO-GO'}</span>
        </section>

        <section className={shared.card} aria-label="Position GPS">
          <h2 className={shared.cardTitle}>Position GPS</h2>
          <strong>{state.gps.latitude}, {state.gps.longitude} · Cap {state.gps.headingLabel}</strong>
          <span>Camp : {state.gps.campDistanceKm} km · Hélisurface : {state.gps.helipadDistanceKm} km</span>
        </section>

        <section className={shared.card} aria-label="Météo et équipements">
          <h2 className={shared.cardTitle}>Météo & équipements</h2>
          <span>
            Air {state.weather.airTempC} °C · Sol {state.weather.groundTempC} °C · Vent {state.weather.windKmh} km/h · Hygro {state.weather.humidityPct} % · Risque {state.weather.risk}
          </span>
          {state.connectedDevices.map((dev) => (
            <span key={dev.id}>{dev.label} : {dev.batteryPct} %</span>
          ))}
        </section>
      </div>

      <Simulator actions={actions} />

      <section className={shared.card} aria-label="Historique des événements">
        <h2 className={shared.cardTitle}>Historique</h2>
        <ol className={styles.log}>
          {state.events.map((evt) => (
            <li key={evt.id} className={styles.logItem}>
              <time className={styles.time} dateTime={evt.timestamp}>{new Date(evt.timestamp).toLocaleTimeString('fr-FR')}</time>
              <span>{evt.message}</span>
            </li>
          ))}
        </ol>
      </section>
    </main>
  )
}
