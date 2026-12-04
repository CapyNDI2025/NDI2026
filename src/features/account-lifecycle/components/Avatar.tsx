import { AVATAR_TONES, colorIndex, initials } from '../avatar.ts'
import shared from '../shared.module.css'
import styles from './Avatar.module.css'

interface AvatarProps {
  /** Identifiant stable (acteur, compte) dont découle la couleur. */
  readonly id: string
  readonly name: string
  /** Le nom est déjà écrit à côté : l'avatar est alors masqué aux lecteurs d'écran. */
  readonly decorative?: boolean
}

/** Pastille à initiales ; sa teinte, tirée de l'identifiant, reste la même d'un écran à l'autre. */
export function Avatar({ id, name, decorative = false }: AvatarProps) {
  return (
    <span className={styles.avatar} data-tone={colorIndex(id, AVATAR_TONES)} aria-hidden={decorative || undefined}>
      <span aria-hidden="true">{initials(name)}</span>
      {decorative ? null : <span className={shared.srOnly}>{name}</span>}
    </span>
  )
}
