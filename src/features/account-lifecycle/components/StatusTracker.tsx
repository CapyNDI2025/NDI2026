import { Ban, Check, Circle, CircleDot, Hourglass, Pause } from 'lucide-react'
import type { ComponentType } from 'react'
import { formatDateTime } from '../format.ts'
import { STATUS_LABELS } from '../labels.ts'
import shared from '../shared.module.css'
import type { HistoryEntry, TrackerStepState, TrackerView } from '../types.ts'
import styles from './StatusTracker.module.css'

interface StatusTrackerProps {
  readonly view: TrackerView
  readonly history: readonly HistoryEntry[]
  readonly label?: string
}

interface StateDisplay {
  readonly Icon: ComponentType<{ readonly size?: number; readonly 'aria-hidden'?: boolean }>
  readonly text: string
  /** L'étape où se trouve la demande, signalée par `aria-current="step"`. */
  readonly current: boolean
}

const STATE_DISPLAY: Readonly<Record<TrackerStepState, StateDisplay>> = {
  done: { Icon: Check, text: 'terminé', current: false },
  current: { Icon: CircleDot, text: 'en cours', current: true },
  waiting: { Icon: Hourglass, text: 'en attente de prise en charge', current: true },
  paused: { Icon: Pause, text: 'en pause, reprise possible', current: true },
  rejected: { Icon: Ban, text: 'refusée, décision définitive', current: true },
  upcoming: { Icon: Circle, text: 'à venir', current: false },
}

function HistoryItem({ entry }: { readonly entry: HistoryEntry }) {
  return (
    <li className={styles.historyItem}>
      <time className={styles.time} dateTime={new Date(entry.at).toISOString()}>
        {formatDateTime(entry.at)}
      </time>
      <span>{STATUS_LABELS[entry.to]}</span>
      {entry.note === null ? null : <span className={shared.muted}>{entry.note}</span>}
    </li>
  )
}

export function StatusTracker({ view, history, label = 'Suivi de ma demande' }: StatusTrackerProps) {
  const chronological = history.toSorted((a, b) => a.at - b.at)
  return (
    <section className={shared.panel} aria-label={label}>
      <div aria-live="polite" className={shared.stack}>
        <p className={shared.title}>{view.statusLabel}</p>
        {view.reason === null ? null : <p className={shared.muted}>Motif : {view.reason}</p>}
      </div>
      <ol className={styles.steps} aria-label="Étapes de la demande">
        {view.steps.map((step) => {
          const { Icon, text, current } = STATE_DISPLAY[step.state]
          return (
            <li
              key={step.id}
              className={`${styles.step} ${styles[step.state]}`}
              aria-current={current ? 'step' : undefined}
            >
              <span key={step.state} className={styles.marker}>
                <Icon size={16} aria-hidden />
              </span>
              <span className={styles.label}>
                {step.label}
                <span className={styles.state}> : {text}</span>
              </span>
              {step.at === null ? null : <span className={styles.time}>{formatDateTime(step.at)}</span>}
            </li>
          )
        })}
      </ol>
      <details className={styles.history}>
        <summary className={styles.summary}>Historique de la demande</summary>
        <ol className={styles.historyList}>
          {chronological.map((entry) => (
            <HistoryItem key={entry.id} entry={entry} />
          ))}
        </ol>
      </details>
    </section>
  )
}
