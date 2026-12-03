import { Eye } from 'lucide-react'
import styles from './ComfortToggle.module.css'

interface ComfortToggleProps {
  readonly enabled: boolean
  readonly onToggle: () => void
}

export function ComfortToggle({ enabled, onToggle }: ComfortToggleProps) {
  return (
    <button type="button" className={styles.toggle} aria-pressed={enabled} onClick={onToggle}>
      <Eye size={20} aria-hidden="true" />
      Mode fatigue
    </button>
  )
}
