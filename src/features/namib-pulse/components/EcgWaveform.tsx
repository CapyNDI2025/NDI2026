import styles from '../pulse.module.css'

interface EcgWaveformProps {
  readonly bpm: number
}

/** Live SVG ECG waveform whose pulse speed and color scale directly with simulated BPM. */
export function EcgWaveform({ bpm }: EcgWaveformProps) {
  const safeBpm = Math.max(40, bpm)
  const durationSec = Number((60 / safeBpm).toFixed(2))
  const stroke = bpm > 130 ? 'var(--namib-red)' : bpm > 105 ? 'var(--namib-amber)' : 'var(--namib-green)'

  return (
    <svg className={styles.ecgSvg} viewBox="0 0 240 52" role="img" aria-label={`Tracé ECG à ${bpm} BPM`}>
      <path
        d="M0 28 H36 L44 22 L50 32 L58 8 L66 46 L74 26 L84 28 H130 L138 22 L144 32 L152 8 L160 46 L168 26 L178 28 H240"
        className={styles.ecgLine}
        style={{ stroke, animationDuration: `${durationSec}s` }}
      />
    </svg>
  )
}
