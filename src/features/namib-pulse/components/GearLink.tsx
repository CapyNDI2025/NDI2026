import { ArrowUpRight } from 'lucide-react'
import { gearHref } from '../../decathlon/gearLink.ts'
import { gearFor } from '../gear.ts'
import styles from './gear-link.module.css'

interface GearLinkProps {
  readonly itemId: string
  readonly itemLabel: string
}

/** « Voir la fiche équipement » under a pack item the Decathlon partner sells, nothing otherwise. */
export function GearLink({ itemId, itemLabel }: GearLinkProps) {
  const product = gearFor(itemId)
  if (!product) return null
  return (
    <a
      className={styles.link}
      href={gearHref(product.id, itemId)}
      aria-label={`Voir la fiche équipement ${product.name}, pour : ${itemLabel}`}
    >
      Voir la fiche équipement
      <ArrowUpRight size={16} aria-hidden="true" />
    </a>
  )
}
