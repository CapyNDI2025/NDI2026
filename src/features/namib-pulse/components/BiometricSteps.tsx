import { formatPercent } from '../format.ts'
import styles from '../pulse.module.css'
import { EcgWaveform } from './EcgWaveform.tsx'
import { MetricIcon } from './IllustratedIcons.tsx'
import { HydrationScene } from './StepScene.tsx'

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
          {locked ? 'Au-dessus de 100' : 'Pouls calme'}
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
          Respirer calmement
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
    <>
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
          <span>{drinking ? 'Je bois…' : 'Boire 500 ml'}</span>
        </button>
        <button type="button" className={`${styles.btn} ${styles.btnGold}`} onClick={onEat}>
          <MetricIcon kind="bolt" />
          <span>{eating ? 'Je mange…' : 'Manger une ration'}</span>
        </button>
      </div>
    </div>
    <div className={styles.stepScene}>
      <HydrationScene hydrationPct={hydrationPct} energyPct={energyPct} drinking={drinking} eating={eating} />
    </div>
    </>
  )
}
