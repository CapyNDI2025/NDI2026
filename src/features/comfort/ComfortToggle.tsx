import { Eye } from 'lucide-react'
import shared from '../account-lifecycle/shared.module.css'
import styles from './ComfortToggle.module.css'

interface ComfortToggleProps {
  readonly enabled: boolean
  readonly onToggle: () => void
}

export function ComfortToggle({ enabled, onToggle }: ComfortToggleProps) {
  return (
    <button type="button" className={styles.toggle} aria-pressed={enabled} title="Mode fatigue" onClick={onToggle}>
      <Eye size={20} aria-hidden="true" />
      <span className={shared.srOnly}>Mode fatigue</span>
    </button>
  )
}
