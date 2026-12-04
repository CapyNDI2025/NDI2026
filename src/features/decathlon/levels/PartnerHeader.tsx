import type { ReactElement } from 'react'
import styles from './levels.module.css'

/** Bloc titre commun au cockpit (sur-titre, titre, intro) ; le titre principal reste le nom du produit. */
export function PartnerHeader(): ReactElement {
  return (
    <header className={styles.partner}>
      <p className={styles.partnerKicker}>Équipement partenaire — Decathlon</p>
      <p className={styles.partnerTitle}>Le paquetage de l’explorateur</p>
      <p className={styles.partnerIntro}>
        Ce que Léa emporte dans le Namib, article par article. Les chaussettes tiennent sur une fiche courte ; le gravel
        a droit à sa géométrie complète, taille par taille.
      </p>
    </header>
  )
}
