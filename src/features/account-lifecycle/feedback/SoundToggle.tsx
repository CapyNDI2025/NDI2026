import { Volume2, VolumeX } from 'lucide-react'
import styles from '../../comfort/ComfortToggle.module.css'
import shared from '../shared.module.css'

interface SoundToggleProps {
  readonly enabled: boolean
  readonly onToggle: () => void
}

/** Même gabarit que le mode fatigue : l'état passe par `aria-pressed`, l'icône ne le porte pas seule. */
export function SoundToggle({ enabled, onToggle }: SoundToggleProps) {
  const Icon = enabled ? Volume2 : VolumeX
  return (
    <button type="button" className={styles.toggle} aria-pressed={enabled} title="Sons" onClick={onToggle}>
      <Icon size={20} aria-hidden="true" />
      <span className={shared.srOnly}>Sons</span>
    </button>
  )
}
