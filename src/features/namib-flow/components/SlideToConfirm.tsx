import { useState, type ChangeEvent } from 'react'
import styles from '../shared.module.css'

interface SlideToConfirmProps {
  readonly label: string
  readonly confirmedLabel: string
  readonly tone: 'danger' | 'warning'
  readonly disabled?: boolean
  readonly onConfirm: () => void
}

const CONFIRM_THRESHOLD = 85

/** Accessible swipe/slide confirmation control built on a native range slider. */
export function SlideToConfirm({
  label,
  confirmedLabel,
  tone,
  disabled = false,
  onConfirm,
}: SlideToConfirmProps) {
  const [progress, setProgress] = useState(0)
  const [confirmed, setConfirmed] = useState(false)

  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    if (disabled || confirmed) {
      return
    }
    const nextValue = Number(event.target.value)
    setProgress(nextValue)
    if (nextValue >= CONFIRM_THRESHOLD) {
      setProgress(100)
      setConfirmed(true)
      onConfirm()
    }
  }

  const handleRelease = (): void => {
    if (!confirmed && progress < CONFIRM_THRESHOLD) {
      setProgress(0)
    }
  }

  const wrapTone = tone === 'danger' ? styles.sliderDanger : styles.sliderWarning
  const fillTone = tone === 'danger' ? styles.sliderFillDanger : styles.sliderFillWarning

  return (
    <div className={`${styles.sliderWrap} ${wrapTone}`}>
      <div
        className={`${styles.sliderFill} ${fillTone}`}
        style={{ transform: `scaleX(${progress / 100})` }}
        aria-hidden="true"
      />
      <span className={styles.sliderText}>{confirmed ? confirmedLabel : label}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={progress}
        aria-label={label}
        disabled={disabled || confirmed}
        className={styles.sliderInput}
        onChange={handleChange}
        onPointerUp={handleRelease}
        onBlur={handleRelease}
      />
    </div>
  )
}
