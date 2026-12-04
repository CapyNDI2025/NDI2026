import type { ProductId } from '../logic.ts'

/**
 * Seconde vie par produit. `fiche` : repris du JSON Weamix (`maintenanceAdv`, `storageAdv`,
 * `labTests`, `careSymbols`, `notice`, `climateImpactKgCO2e`, rubriques « Conseils d'entretien »
 * et « Protection du cadre »). `service` et `conseil` ne viennent pas du JSON : ce sont des pistes,
 * jamais des engagements commerciaux.
 */
export type LifeSource = 'fiche' | 'service' | 'conseil'

export interface LifeItem {
  readonly id: string
  readonly title: string
  readonly body: string
  readonly source: LifeSource
  readonly href?: string
}

export interface SecondLifePlan {
  readonly heading: string
  readonly intro: string
  readonly items: readonly LifeItem[]
}

export const SOURCE_LABELS: Readonly<Record<LifeSource, string>> = {
  fiche: 'Fiche produit',
  service: 'Service possible',
  conseil: 'Conseil',
}

const BIKE_NOTICE_URL =
  'https://cdn.decathlon-share.com/product-user-guide/620278fb514df/world-usg-multilingual-bike-manual.pdf'

const SECOND_LIFE: Partial<Readonly<Record<ProductId, SecondLifePlan>>> = {
  velo: {
    heading: 'Seconde vie du gravel : entretenir, réparer, transmettre',
    intro: 'Un vélo bien suivi roule des années, même après une traversée de sable.',
    items: [
      { id: 'entretien', source: 'fiche', title: 'Entretien après chaque sortie', body: 'Nettoyer sans jet haute pression, essuyer au chiffon sec, lubrifier la transmission. Avant de partir : pression des pneus (2,5 à 3,5 bar) et freins.' },
      { id: 'stockage', source: 'fiche', title: 'Stockage', body: 'Endroit sec et tempéré. En milieu salin, lavage systématique après chaque utilisation.' },
      { id: 'notice', source: 'fiche', title: 'Réparer soi-même', body: 'Livré avec une clé dynamométrique et de la graisse pour tige de selle. Notice multilingue du vélo (PDF).', href: BIKE_NOTICE_URL },
      { id: 'pieces', source: 'fiche', title: 'Pièces référencées', body: 'Valves tubeless réf. 8551979, liquide préventif réf. 8363393, stickers de protection du cadre réf. 8486947.' },
      { id: 'atelier', source: 'service', title: 'Montage, réglage, révision', body: 'Peuvent être confiés à un atelier Decathlon : le créneau se demande en magasin, aucune disponibilité n’est garantie ici.' },
      { id: 'occasion', source: 'service', title: 'Reprise ou occasion', body: 'Quand il ne vous sert plus, le vélo peut être revendu d’occasion ou proposé à la reprise, selon les offres du magasin.' },
    ],
  },
  chaussettes: {
    heading: 'Seconde vie des chaussettes : faire durer, puis recycler',
    intro: 'Un petit produit, mais un lot de 3 paires qui doit tenir toute la saison.',
    items: [
      { id: 'tests', source: 'fiche', title: 'Durabilité testée', body: 'Tests en laboratoire : résistance à l’abrasion, vieillissement accéléré, lavages répétés. Talon et pointe renforcés.' },
      { id: 'lavage', source: 'fiche', title: 'Entretien', body: 'Laver avant la première utilisation, puis en programme délicat. Ne pas nettoyer à sec.' },
      { id: 'fin-de-vie', source: 'fiche', title: 'Fin de vie', body: '0,014 kg CO₂e sur les 1,45 kg du cycle de vie : l’impact se joue surtout à l’usage et au lavage.' },
      { id: 'chiffon', source: 'conseil', title: 'Deuxième usage', body: 'Une paire trouée devient un chiffon pour lustrer la chaîne du gravel.' },
      { id: 'collecte', source: 'conseil', title: 'Recyclage', body: 'Textile usé : à déposer dans un point de collecte textile plutôt qu’à la poubelle.' },
    ],
  },
}

export function secondLifeFor(productId: ProductId): SecondLifePlan | undefined {
  return SECOND_LIFE[productId]
}
