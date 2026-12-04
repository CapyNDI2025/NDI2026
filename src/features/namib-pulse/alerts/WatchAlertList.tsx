import { useEffect, useState } from 'react'
import { useComfortMode } from '../../comfort/useComfortMode.ts'
import { namibClock } from '../vitals.ts'
import { subscribeWatchAlerts, type WatchAlert } from './channel.ts'
import { describeWatchAlert } from './watch-alert.ts'
import styles from './alerts.module.css'

const MAX_ALERTS = 5

interface WatchAlertListProps {
  /** Start of the sentence read out for each new alert, e.g. « Alerte transmise au QG ». */
  readonly announce: string
  /** Shown until the first alert arrives. */
  readonly empty: string
}

function keepLatest(current: readonly WatchAlert[], alert: WatchAlert): readonly WatchAlert[] {
  return current.some((known) => known.id === alert.id) ? current : [alert, ...current].slice(0, MAX_ALERTS)
}

function announcement(prefix: string, alert: WatchAlert): string {
  return `${prefix} à ${namibClock(alert.at)} : ${describeWatchAlert(alert)}${alert.simulated ? ' (simulée)' : ''}.`
}

/** Live list of the alerts sent by Léa's watch, newest first, with a polite announcement for screen readers. */
export function WatchAlertList({ announce, empty }: WatchAlertListProps) {
  const [alerts, setAlerts] = useState<readonly WatchAlert[]>([])
  const { enabled: calm } = useComfortMode()
  useEffect(() => subscribeWatchAlerts((alert) => setAlerts((current) => keepLatest(current, alert))), [])
  const latest = alerts[0]

  return (
    <div className={styles.feed} data-motion={calm ? 'off' : 'on'}>
      <output className={styles.announce} aria-live="polite">
        {latest ? announcement(announce, latest) : empty}
      </output>
      {alerts.length > 0 && (
        <ol className={styles.list}>
          {alerts.map((alert) => (
            <li key={alert.id} className={styles.item}>
              <time className={styles.time} dateTime={new Date(alert.at).toISOString()}>
                {namibClock(alert.at)}
              </time>
              <span>{describeWatchAlert(alert)}</span>
              {alert.simulated && <span className={styles.tag}>simulé</span>}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
