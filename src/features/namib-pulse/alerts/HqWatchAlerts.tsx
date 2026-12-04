import pulse from '../pulse.module.css'
import { WatchAlertList } from './WatchAlertList.tsx'
import styles from './HqWatchAlerts.module.css'

/** Star Command panel: the alerts of Léa's watch, live, and her watch twin one click away in another tab. */
export function HqWatchAlerts() {
  return (
    <section className={`${pulse.card} ${styles.panel}`} aria-labelledby="hq-watch-alerts">
      <div className={styles.head}>
        <h2 id="hq-watch-alerts" className={styles.title}>Alertes de Léa</h2>
        <a className={styles.link} href="/montre" target="_blank" rel="noopener noreferrer">
          Ouvrir sa montre (nouvel onglet)
        </a>
      </div>
      <WatchAlertList announce="Alerte reçue de la NamibPulse X1" empty="Aucune alerte reçue depuis l’ouverture du QG." />
    </section>
  )
}
