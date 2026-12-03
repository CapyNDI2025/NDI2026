import type { MascotMood } from '../types.ts'
import styles from '../shared.module.css'

interface QrX16MascotProps {
  readonly mood: MascotMood
  readonly message: string
}

const MOOD_LABELS: Readonly<Record<MascotMood, string>> = {
  calm: 'QrX16 calme',
  attentive: 'QrX16 attentif',
  alert: 'QrX16 en alerte',
}

/** Utility robot companion QrX16 with adaptive facial visor and concise 1-2 sentence bubble. */
export function QrX16Mascot({ mood, message }: QrX16MascotProps) {
  const visorColor =
    mood === 'alert'
      ? 'var(--namib-red)'
      : mood === 'attentive'
        ? 'var(--namib-amber)'
        : 'var(--namib-green)'

  return (
    <section className={styles.mascotRow} aria-label={MOOD_LABELS[mood]}>
      <svg width="64" height="64" viewBox="0 0 64 64" role="img" aria-label={MOOD_LABELS[mood]}>
        <line x1="32" y1="6" x2="32" y2="14" stroke="var(--namib-ink)" strokeWidth="3" strokeLinecap="round" />
        <circle cx="32" cy="5" r="4" fill={visorColor} />
        <rect x="12" y="14" width="40" height="36" rx="12" fill="var(--namib-surface-strong)" stroke="var(--namib-ink)" strokeWidth="3" />
        <rect x="18" y="22" width="28" height="16" rx="6" fill="var(--namib-ink)" />
        <circle cx="26" cy="30" r={mood === 'alert' ? 3.5 : 3} fill={visorColor} />
        <circle cx="38" cy="30" r={mood === 'alert' ? 3.5 : 3} fill={visorColor} />
        <path
          d={mood === 'alert' ? 'M25 44 L32 41 L39 44' : 'M26 42 Q32 45 38 42'}
          fill="none"
          stroke="var(--namib-ink)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <rect x="22" y="52" width="20" height="6" rx="3" fill="var(--namib-border-strong)" />
      </svg>
      <div className={`${styles.bubble} ${mood === 'alert' ? styles.bubbleAlert : ''}`}>
        <span>{message}</span>
      </div>
    </section>
  )
}
