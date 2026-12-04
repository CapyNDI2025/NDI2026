import { CrossLink } from '../../components/CrossLink.tsx'
import { EXPEDITION_LINKS } from './catalogExpedition.ts'
import type { ProductId } from './logic.ts'
import styles from './WatchDemoLink.module.css'

interface ExpeditionLinkCardProps {
  readonly productId: ProductId
}

/** Sur un article imaginaire de l'expédition, le lien vers la page de l'application qui l'utilise. */
export function ExpeditionLinkCard({ productId }: ExpeditionLinkCardProps) {
  const link = EXPEDITION_LINKS[productId]
  if (!link) return null
  return (
    <aside className={styles.bridge} aria-label="Dans l’expédition">
      <CrossLink href={link.href}>{link.label}</CrossLink>
    </aside>
  )
}
