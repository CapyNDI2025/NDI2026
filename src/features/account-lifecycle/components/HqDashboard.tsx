import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import shared from '../shared.module.css'
import { describeReceived, formatElapsed, formatRequestCount, hqStats } from '../stats.ts'
import type { CountKey } from '../stats.ts'
import type { Account, Notification } from '../types.ts'
import { Sparkline } from './Sparkline.tsx'
import styles from './HqDashboard.module.css'

interface HqDashboardProps {
  readonly accounts: readonly Account[]
  /** Boîte du QG : chaque rappel de fermeture y arrive, envoyé à toute l'équipe. */
  readonly notifications: readonly Notification[]
  readonly now: number
}

const COUNTS = [
  ['toProcess', 'Demandes à traiter'],
  ['paused', 'Demandes en pause'],
  ['active', 'Comptes actifs'],
  ['closureScheduled', 'Fermetures programmées'],
  ['remindersSent', 'Rappels envoyés'],
  ['closed', 'Comptes fermés'],
] as const satisfies readonly (readonly [CountKey, string])[]

const COUNT_MS = 700

/**
 * Le chiffre « compte » jusqu'à la cible (ease-out cubique) ; si elle change en route, il repart de la valeur affichée.
 * Sans `matchMedia` (jsdom) ou sous `prefers-reduced-motion: reduce`, le chiffre final s'affiche d'emblée.
 */
function useCountUp(target: number): number {
  const [animate] = useState(() => typeof window.matchMedia === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [shown, setShown] = useState(0)
  const current = useRef(0)
  useEffect(() => {
    const from = current.current
    let start: number | null = null
    let frame = 0
    const step = (time: number) => {
      start ??= time
      const progress = Math.min(1, (time - start) / COUNT_MS)
      current.current = Math.round(from + (target - from) * (1 - (1 - progress) ** 3))
      setShown(current.current)
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    if (animate) frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [animate, target])
  return animate ? shown : target
}

function Figure({ label, className, children }: { readonly label: string; readonly className: string | undefined; readonly children: ReactNode }) {
  return (
    <div className={`${shared.panel} ${styles.card} ${className}`}>
      <dt className={shared.muted}>{label}</dt>
      <dd className={`${shared.title} ${styles.value}`}>{children}</dd>
    </div>
  )
}

/** Le chiffre animé est masqué aux lecteurs d'écran, qui lisent la valeur finale tout de suite. */
function CountFigure({ label, value }: { readonly label: string; readonly value: number }) {
  const shown = useCountUp(value)
  return (
    <Figure label={label} className={styles.count}>
      <span aria-hidden="true">{shown}</span>
      <span className={shared.srOnly}>{value}</span>
    </Figure>
  )
}

/** Chiffres clés en tête de l'espace QG : compteurs, délais et demandes reçues sur 7 jours. */
export function HqDashboard({ accounts, notifications, now }: HqDashboardProps) {
  const titleId = useId()
  const stats = hqStats({ accounts, notifications }, now)
  const { averageValidationMs: average, oldestWaitMs: oldest, receivedPerDay: days } = stats
  return (
    <section className={shared.stack} aria-labelledby={titleId}>
      <h3 id={titleId} className={shared.title}>Tableau de bord</h3>
      <dl className={styles.grid}>
        {COUNTS.map(([key, label]) => <CountFigure key={key} label={label} value={stats[key]} />)}
        <Figure label="Délai moyen de validation" className={styles.insight}>
          {average === null ? 'Aucune demande validée' : formatElapsed(average)}
        </Figure>
        <Figure label="Plus ancienne demande en attente" className={styles.insight}>
          {oldest === null ? 'Aucune demande en attente' : `depuis ${formatElapsed(oldest)}`}
        </Figure>
        <Figure label="Demandes reçues sur 7 jours" className={`${styles.insight} ${styles.trend}`}>
          {formatRequestCount(stats.receivedTotal)}
          <Sparkline values={days.map((day) => day.count)} label={describeReceived(days)} />
        </Figure>
      </dl>
    </section>
  )
}
