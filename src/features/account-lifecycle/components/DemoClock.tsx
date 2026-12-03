import { DAY_MS, HOUR_MS } from '../config.ts'
import { formatDateTime } from '../format.ts'
import shared from '../shared.module.css'
import styles from './DemoClock.module.css'

interface DemoClockProps {
  readonly now: number
  readonly onAdvance: (ms: number) => void
  readonly onReset: () => void
}

const ADVANCES: readonly { readonly label: string; readonly ms: number }[] = [
  { label: '+1 heure', ms: HOUR_MS },
  { label: '+1 jour', ms: DAY_MS },
  { label: '+3 jours', ms: 3 * DAY_MS },
]

export function DemoClock({ now, onAdvance, onReset }: DemoClockProps) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.title}>Horloge de démonstration</h2>
      <p className={shared.muted}>
        Cette horloge sert à montrer les rappels et fermetures programmées : avancez-la pour simuler le temps qui passe.
      </p>
      <time className={styles.clock} dateTime={new Date(now).toISOString()}>
        {formatDateTime(now)}
      </time>
      <div className={shared.row}>
        {ADVANCES.map((advance) => (
          <button key={advance.label} type="button" className={shared.button} onClick={() => onAdvance(advance.ms)}>
            {advance.label}
          </button>
        ))}
        <button type="button" className={shared.button} onClick={onReset}>
          Revenir au présent
        </button>
      </div>
    </section>
  )
}
