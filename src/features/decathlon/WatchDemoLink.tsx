import { Watch } from 'lucide-react'
import { CrossLink } from '../../components/CrossLink.tsx'
import { PARTNER_WATCH } from './gearLink.ts'
import type { ProductId } from './logic.ts'
import styles from './WatchDemoLink.module.css'

interface WatchDemoLinkProps {
  readonly productId: ProductId
}

/** On the partner watch page only, a bridge to the NamibPulse X1 digital twin built by the team (/montre). */
export function WatchDemoLink({ productId }: WatchDemoLinkProps) {
  if (productId !== PARTNER_WATCH) return null
  return (
    <aside className={styles.bridge} aria-label="Démo de la montre de l’expédition">
      <p className={styles.text}>Léa porte la NamibPulse X1 dans le Namib : pouls, eau, énergie et alertes au QG, en direct.</p>
      <CrossLink href="/montre" variant="primary">
        <Watch size={20} aria-hidden="true" />
        Essayer la NamibPulse X1 en démo
      </CrossLink>
    </aside>
  )
}
