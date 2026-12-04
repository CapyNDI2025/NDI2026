import type { CSSProperties } from 'react'
import type { NamibPulseState } from '../types.ts'
import { sparks, victoryTiles } from '../victory.ts'
import styles from './victory.module.css'

const BURST = sparks(10)

function Trophy() {
  return (
    <svg className={styles.trophy} width="112" height="112" viewBox="0 0 64 64" aria-hidden="true">
      <path d="M14 14 H6 A8 8 0 0 0 16 28" fill="none" stroke="var(--namib-gold-dark)" strokeWidth="4" strokeLinecap="round" />
      <path d="M50 14 H58 A8 8 0 0 1 48 28" fill="none" stroke="var(--namib-gold-dark)" strokeWidth="4" strokeLinecap="round" />
      <path d="M14 8 H50 V24 A18 18 0 0 1 14 24 Z" fill="var(--namib-gold)" stroke="var(--namib-ink)" strokeWidth="3" />
      <path d="M22 14 V24 A10 10 0 0 0 27 32" fill="none" stroke="var(--namib-bg)" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      <rect x="28" y="40" width="8" height="8" fill="var(--namib-gold-dark)" stroke="var(--namib-ink)" strokeWidth="3" />
      <rect x="18" y="48" width="28" height="9" rx="3" fill="var(--pulse-dune)" stroke="var(--namib-ink)" strokeWidth="3" />
    </svg>
  )
}

/** End-of-raid celebration: the trophy bursts in, then the four numbers of the day land one by one. */
export function RaidVictory({ state }: { readonly state: NamibPulseState }) {
  return (
    <section className={styles.victory} aria-labelledby="raid-victory-title">
      <div className={styles.stage}>
        {BURST.map((spark) => (
          <span
            key={spark.id}
            className={styles.spark}
            data-accent={spark.accent}
            style={{ '--angle': `${spark.angle}deg`, '--reach': `${spark.distance}px` } as CSSProperties}
            aria-hidden="true"
          />
        ))}
        <Trophy />
      </div>
      <h2 id="raid-victory-title" className={styles.title}>Hélisurface atteinte !</h2>
      <p className={styles.lead}>Raid du jour {state.dayNumber} bouclé. Le bilan part au QG.</p>
      <dl className={styles.tiles}>
        {victoryTiles(state).map((tile) => (
          <div key={tile.id} className={styles.tile} data-accent={tile.accent}>
            <dt className={styles.tileLabel}>{tile.label}</dt>
            <dd className={styles.tileValue}>{tile.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
