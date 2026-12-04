import { buildSkus, createProduct } from './catalogCore.ts'
import type { DecathlonProduct, ProductId, ProductModel } from './logic.ts'

const IMAGINARY_NOTICE = 'Article imaginaire de l’expédition · non vendu, non livré'
const UNRATED = 'non noté'

/** Modèle unique, sans photo (la fiche affiche le visuel de repli) et sans stock : l'article n'existe pas. */
function expeditionModel(
  id: string,
  colorLabel: string,
  colorToken: ProductModel['colorToken'],
  composition: string,
  version: string,
): ProductModel {
  return { id, colorLabel, colorToken, composition, images: [], skus: buildSkus(`exp-${id}`, [[version, 0]], 0, false) }
}

/** Page de l'application à laquelle renvoie un article de l'expédition. */
export interface ExpeditionLink {
  readonly href: string
  readonly label: string
}

export const EXPEDITION_LINKS: Partial<Readonly<Record<ProductId, ExpeditionLink>>> = {
  toyota: { href: '/hq', label: 'Voir le tableau andon du QG' },
  housse: { href: '/voyage', label: 'Retrouver QrX16 sur le voyage' },
  bracelet: { href: '/montre', label: 'Ouvrir la NamibPulse X1' },
  gourde: { href: '/montre', label: 'Voir l’alerte « Gourde vide » de la montre' },
}

export const CATALOG_EXPEDITION: readonly DecathlonProduct[] = [
  createProduct({
    imaginary: true,
    meta: ['toyota', 'shelter', 'TOYOTA · QG DE L’EXPÉDITION', 'Land Cruiser de ravitaillement du QG, livré avec son andon', 0, 0, IMAGINARY_NOTICE],
    copy: [
      'Le 4x4 qui monte l’eau et les rations jusqu’au bivouac. Si quelque chose cloche, on tire le cordon : tout le convoi s’arrête et quelqu’un vient voir.',
      'Châssis échelle, réservoir d’eau de 200 L, cordon andon relié au tableau du QG. Flux tiré : il ne repart que lorsque le bivouac a consommé ce qu’il a livré la veille.',
      'Voiture tout-terrain qui apporte l’eau au camp. Un cordon permet d’arrêter le convoi en cas de problème.',
    ],
    jargon: [['Andon', 'Cordon qui arrête la chaîne dès qu’un problème apparaît. Ici, il arrête le convoi.'], ['Flux tiré', 'On ne livre que ce qui a été consommé : pas de bidons qui chauffent au soleil en attendant.']],
    benefits: [['andon', 'Andon de série', 'Un cordon par portière, relié au QG.'], ['flux', 'Flux tiré', 'Départ déclenché par la consommation du bivouac.'], ['eau', 'Réservoir 200 L', 'Prévu pour quatre jours de marche.']],
    specs: [['cordon', 'Cordon andon', 'Tirer le cordon allume le voyant du QG et immobilise le convoi jusqu’à ce que la cause soit comprise. Ne pas utiliser comme poignée de maintien.'], ['plateau', 'Plateau arrière', 'Bidons, rations et une caisse de pièces détachées pour QrX16.']],
    accessories: ['Cordon andon de rechange', 'Housse anti-sable pour QrX16', 'Gourde inox Quechua 0,8 L'],
    reviews: [['toyota-exp', 'expert', 'Le chef de convoi · QG', UNRATED, 'Onze arrêts le premier jour, dont un vraiment utile : une roue mal serrée. Arrivés en retard, mais avec quatre roues.'], ['toyota-deb', 'debutant', 'Léa · Bivouac', UNRATED, 'Je ne l’ai jamais vu. L’eau arrive tous les soirs à la même heure.']],
    models: [expeditionModel('qg-toyota', 'sable', 'sand', 'Carrosserie acier · Cordon andon en polyester tressé', 'Version plateau')],
  }),
  createProduct({
    imaginary: true,
    meta: ['housse', 'backpack', 'ATELIER DE L’EXPÉDITION', 'Housse anti-sable pour robot-mule QrX16', 0, 0, IMAGINARY_NOTICE],
    copy: [
      'Protège QrX16 du sable pendant les pauses et la nuit. S’enfile par l’avant en une minute, robot à l’arrêt.',
      'Toile polyester enduite 600D, fenêtre souple devant la visière, passage d’antenne, cordon de serrage. Ne pas laisser sur un robot en marche : il ne verrait plus où il va.',
      'Housse qui protège le robot de l’expédition du sable quand il ne marche pas.',
    ],
    jargon: [['600D', 'Grosseur du fil de la toile : plus le chiffre est haut, mieux elle résiste aux frottements.'], ['Robot-mule', 'Robot qui porte une partie du chargement de Léa pendant le raid.']],
    benefits: [['sable', 'Anti-sable', 'Moins de grains dans les articulations.'], ['visiere', 'Fenêtre de visière', 'QrX16 garde un œil sur le camp.']],
    specs: [['toile', 'Toile 600D enduite', 'Coutures doublées, bas lesté pour tenir au vent du soir.']],
    accessories: ['Sac de transport de la housse', 'Brosse à sable'],
    reviews: [['housse-exp', 'expert', 'L’équipe technique · QG', UNRATED, 'Moins de sable dans les articulations, donc moins de tickets le lendemain matin.'], ['housse-deb', 'debutant', 'Léa · Bivouac', UNRATED, 'La nuit, on dirait un fantôme. Il ne s’en plaint pas.']],
    models: [expeditionModel('qrx16-housse', 'gris sable', 'sand', 'Toile 100 % Polyester enduit 600D', 'Taille QrX16')],
  }),
  createProduct({
    imaginary: true,
    meta: ['bracelet', 'wearable', 'NAMIBPULSE', 'Bracelet de rechange pour NamibPulse X1, 22 mm', 0, 0, IMAGINARY_NOTICE],
    copy: [
      'Se change sans outil en dix secondes, sous le soleil comme sous la tente. Ne mesure rien : c’est la montre qui travaille.',
      'Silicone 22 mm, pompe à ressort, boucle inox, sept crans de réglage. Compatible NamibPulse X1 uniquement. N’améliore ni la VO2 Max ni l’autonomie.',
      'Bracelet de remplacement pour la montre de Léa. Se change à la main.',
    ],
    jargon: [['Pompe à ressort', 'Petite tige qui tient le bracelet à la montre. On la pousse avec l’ongle pour le retirer.']],
    benefits: [['outil', 'Sans outil', 'Changement à la main en dix secondes.'], ['crans', 'Sept crans', 'Le cardio lit mieux un bracelet bien serré.']],
    specs: [['silicone', 'Silicone 22 mm', 'Se rince à l’eau de la gourde. Le sable part, la couleur reste.']],
    accessories: ['Pompes à ressort de rechange (×2)'],
    reviews: [['bracelet-exp', 'expert', 'Le médecin du QG', UNRATED, 'Le pouls remonte mieux quand le bracelet est serré d’un cran. Celui-ci a des crans.'], ['bracelet-deb', 'debutant', 'Léa · Namib, jour 3', UNRATED, 'L’ancien était noir. Il est devenu beige. Celui-ci est noir.']],
    models: [expeditionModel('x1-bracelet', 'noir', 'black', 'Silicone · Boucle acier inoxydable', '22 mm')],
  }),
  createProduct({
    imaginary: true,
    meta: ['gourde', 'backpack', 'ATELIER DE L’EXPÉDITION', 'Gourde Jidoka 0,75 L, arrêt sur défaut', 0, 0, IMAGINARY_NOTICE],
    copy: [
      'Verse normalement tant que l’eau est propre. Dès qu’un grain de sable passe dans le goulot, elle se ferme et attend qu’on la rince.',
      'Capteur optique dans le goulot, clapet à fermeture immédiate, réarmement manuel après rinçage. Le défaut est arrêté à la source : on ne boit pas le sable pour le signaler ensuite.',
      'Gourde qui se ferme toute seule quand il y a du sable dans l’eau. On la rince, puis elle verse de nouveau.',
    ],
    jargon: [['Jidoka', 'Arrêter dès qu’un défaut apparaît, plutôt que de le laisser passer et de corriger plus tard.'], ['Réarmement manuel', 'Elle ne repart pas toute seule : on rince le goulot, puis on appuie sur le bouton.']],
    benefits: [['arret', 'Arrêt sur défaut', 'Clapet fermé au premier grain de sable.'], ['rincage', 'Réarmement après rinçage', 'Bouton sous le bouchon.']],
    specs: [['goulot', 'Goulot à capteur', 'Capteur optique et clapet inox. Le sirop de menthe n’est pas considéré comme un défaut.']],
    accessories: ['Brosse de goulot', 'Bouchon de rechange'],
    reviews: [['gourde-exp', 'expert', 'Le responsable qualité · QG', UNRATED, 'Quatre arrêts sur une étape de dunes. Quatre fois, il y avait du sable.'], ['gourde-deb', 'debutant', 'Léa · Namib, jour 2', UNRATED, 'Elle s’est fermée au moment où j’avais soif. Après rinçage, l’eau était meilleure.']],
    models: [expeditionModel('jidoka-gourde', 'inox brossé', 'frost', 'Acier inoxydable 18/8 · Clapet et capteur dans le goulot', '0,75 L')],
  }),
]
