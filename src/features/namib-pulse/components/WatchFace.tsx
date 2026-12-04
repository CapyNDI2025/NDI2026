import type { WatchTelemetry } from '../types.ts'
import { bpmTone, describeVitals, energyTone, hydrationTone, isHeartRacing, ringFill } from '../vitals.ts'
import { EcgWaveform } from './EcgWaveform.tsx'
import { MetricIcon } from './IllustratedIcons.tsx'
import styles from './watch.module.css'

interface WatchFaceProps {
  readonly watch: WatchTelemetry
  readonly heading: string
}

interface RingProps {
  readonly radius: number
  readonly pct: number
  readonly kind: 'water' | 'energy'
  readonly tone: string
}

function Ring({ radius, pct, kind, tone }: RingProps) {
  return (
    <>
      <circle className={styles.ringTrack} cx="100" cy="100" r={radius} />
      <circle
        className={styles.ring}
        data-kind={kind}
        data-tone={tone}
        cx="100"
        cy="100"
        r={radius}
        pathLength={100}
        strokeDasharray={`${ringFill(pct)} 100`}
        transform="rotate(-90 100 100)"
      />
    </>
  )
}

/** The NamibPulse X1 itself: a rugged watch whose two rings are Léa's water and energy. */
export function WatchFace({ watch, heading }: WatchFaceProps) {
  const pulseTone = bpmTone(watch.bpm)

  return (
    <div className={styles.watch}>
      <div className={styles.bezel}>
        <svg className={styles.rings} viewBox="0 0 200 200" role="img" aria-label={describeVitals(watch)}>
          <Ring radius={88} pct={watch.hydrationPct} kind="water" tone={hydrationTone(watch.hydrationPct)} />
          <Ring radius={72} pct={watch.energyPct} kind="energy" tone={energyTone(watch.energyPct)} />
        </svg>
        <div className={styles.dial} aria-hidden="true">
          <span className={styles.dialMeta}>{watch.ambientTempC} °C</span>
          <span className={styles.bpm} data-tone={pulseTone}>
            <span className={isHeartRacing(watch.bpm) ? styles.heartRacing : styles.heart}>
              <MetricIcon kind="heart" />
            </span>
            {watch.bpm}
          </span>
          <span className={styles.dialUnit}>BPM</span>
          <span className={styles.ecg}>
            <EcgWaveform bpm={watch.bpm} />
          </span>
          <span className={styles.dialMeta}>{heading}</span>
        </div>
      </div>
    </div>
  )
}
