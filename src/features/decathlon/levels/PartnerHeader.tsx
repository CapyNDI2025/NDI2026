import type { ReactElement } from 'react'
import styles from './levels.module.css'

/** Bloc titre commun au cockpit (sur-titre, titre, intro) ; le titre principal reste le nom du produit. */
export function PartnerHeader(): ReactElement {
  return (
    <header className={styles.partner}>
      <p className={styles.partnerKicker}>Équipement partenaire — Decathlon</p>
      <p className={styles.partnerTitle}>Le paquetage de l’explorateur</p>
      <p className={styles.partnerIntro}>
        Chaque article a sa propre fiche : simple pour les chaussettes, technique pour le gravel. Tailles, entretien et
        seconde vie suivent l’objet.
      </p>
    </header>
  )
}
