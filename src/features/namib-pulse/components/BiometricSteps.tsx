import type { NamibPulseState } from '../types.ts'
import { formatPercent } from '../format.ts'
import styles from '../pulse.module.css'
import { EcgWaveform } from './EcgWaveform.tsx'
import { MetricIcon, StepIllustration } from './IllustratedIcons.tsx'

interface StressLockStepProps {
  readonly bpm: number
  readonly breathing: boolean
  readonly onToggleBreathing: (active: boolean) => void
}

function breathingHint(locked: boolean, breathing: boolean): string {
  if (!locked) {
    return 'Rythme cardiaque stabilisé !'
  }
  return breathing
    ? 'Inspirez quand l’anneau grandit, expirez quand il se resserre.'
    : 'Descendez sous 100 BPM pour déverrouiller la suite.'
}

/** Card 3: animated ECG & guided breathing circle to drop BPM below 100. */
export function StressLockStep({ bpm, breathing, onToggleBreathing }: StressLockStepProps) {
  const locked = bpm >= 100

  return (
    <div className={styles.card}>
      <div className={styles.sheetTop}>
        <span className={`${styles.hudPill} ${locked ? styles.hudDanger : styles.hudOk}`}>
          <MetricIcon kind="heart" />
          <span className={styles.bigBpm}>{bpm} BPM</span>
        </span>
        <span className={`${styles.hudPill} ${locked ? styles.hudDanger : styles.hudOk}`}>
          {locked ? 'SEUIL > 100' : 'CALME OK'}
        </span>
      </div>

      <EcgWaveform bpm={bpm} />

      <div className={styles.breathBox}>
        <div className={`${styles.breathRing} ${breathing ? styles.breathActive : ''}`} aria-hidden="true">
          {breathing ? (
            <>
              <span className={styles.breathIn}>Inspirez</span>
              <span className={styles.breathOut}>Expirez</span>
            </>
          ) : (
            'Prêt'
          )}
        </div>
        <p className={styles.muted}>
          {breathingHint(locked, breathing)}
        </p>
        <button
          type="button"
          className={`${styles.btn} ${breathing ? styles.btnPrimary : styles.btnBlue}`}
          aria-pressed={breathing}
          onClick={() => onToggleBreathing(!breathing)}
        >
          {breathing ? 'RESPIRATION EN COURS…' : 'RESPIRER / SE CALMER'}
        </button>
      </div>
    </div>
  )
}

interface HydrationEnergyStepProps {
  readonly hydrationPct: number
  readonly energyPct: number
  readonly drinking: boolean
  readonly eating: boolean
  readonly onDrink: () => void
  readonly onEat: () => void
}

/** Card 4: biometric thirst & hunger lock with animated progressive recovery gauges. */
export function HydrationEnergyStep({
  hydrationPct,
  energyPct,
  drinking,
  eating,
  onDrink,
  onEat,
}: HydrationEnergyStepProps) {
  return (
    <div className={styles.card}>
      <div className={styles.sheetTop}>
        <span className={styles.hudPill}><MetricIcon kind="drop" /> Eau {formatPercent(hydrationPct)}</span>
        <span className={styles.hudPill}><MetricIcon kind="bolt" /> Énergie {formatPercent(energyPct)}</span>
      </div>

      <div className={styles.gaugeTrack} aria-label={`Hydratation ${formatPercent(hydrationPct)}`}>
        <div
          className={`${styles.gaugeFill} ${hydrationPct < 30 ? styles.fillRed : styles.fillBlue}`}
          style={{ transform: `scaleX(${Math.min(1, hydrationPct / 100)})` }}
        />
      </div>

      <div className={styles.gaugeTrack} aria-label={`Énergie ${formatPercent(energyPct)}`}>
        <div
          className={`${styles.gaugeFill} ${energyPct < 25 ? styles.fillRed : styles.fillGreen}`}
          style={{ transform: `scaleX(${Math.min(1, energyPct / 100)})` }}
        />
      </div>

      <div className={styles.gridTwo}>
        <button type="button" className={`${styles.btn} ${styles.btnBlue}`} onClick={onDrink}>
          <MetricIcon kind="drop" />
          <span>{drinking ? 'EN COURS…' : 'BOIRE 500 ML'}</span>
        </button>
        <button type="button" className={`${styles.btn} ${styles.btnGold}`} onClick={onEat}>
          <MetricIcon kind="bolt" />
          <span>{eating ? 'EN COURS…' : 'MANGER RATION'}</span>
        </button>
      </div>
    </div>
  )
}

/** Card 6: Duolingo-style automatic watch summary on arrival at helipad. */
export function RaidVictoryStep({ state }: { readonly state: NamibPulseState }) {
  return (
    <div className={styles.card}>
      <div className={styles.sheetTop}>
        <StepIllustration stepId="helipad-finish" />
        <div>
          <strong>Hélisurface atteinte !</strong>
          <p className={styles.muted}>Bilan transmis au QG par NamibPulse X1</p>
        </div>
      </div>

      <div className={styles.gridTwo}>
        <div className={styles.card}>
          <small>Distance</small>
          <strong>{state.stats.distanceKm} km</strong>
        </div>
        <div className={styles.card}>
          <small>Pic BPM maîtrisé</small>
          <strong>{state.stats.peakBpm} BPM</strong>
        </div>
        <div className={styles.card}>
          <small>Eau bue</small>
          <strong>{state.stats.waterConsumedMl} ml</strong>
        </div>
        <div className={styles.card}>
          <small>Vigilance QG</small>
          <strong>{formatPercent(state.watch.vigilancePct)}</strong>
        </div>
      </div>
    </div>
  )
}
