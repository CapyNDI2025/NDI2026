import { buildEcgPath, ecgBeatSeconds } from '../ecg.ts'
import styles from '../pulse.module.css'

interface EcgWaveformProps {
  readonly bpm: number
}

/** Six beats: four fill the 320-unit view, the rest scroll in while the trace shifts by one beat. */
const ECG_PATH = buildEcgPath(6)

/** Live ECG trace that scrolls one heartbeat per beat and turns amber then red with the heart rate. */
export function EcgWaveform({ bpm }: EcgWaveformProps) {
  const stroke = bpm > 130 ? 'var(--namib-red)' : bpm > 105 ? 'var(--namib-amber)' : 'var(--namib-green)'

  return (
    <svg className={styles.ecgSvg} viewBox="0 0 320 52" preserveAspectRatio="none" role="img" aria-label={`Tracé ECG à ${bpm} BPM`}>
      <g className={styles.ecgScroll} style={{ animationDuration: `${ecgBeatSeconds(bpm)}s` }}>
        <path d={ECG_PATH} className={styles.ecgLine} style={{ stroke }} />
      </g>
    </svg>
  )
}
