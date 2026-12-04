import { buildSkus, createProduct, decathlonImages } from './catalogCore.ts'
import type { DecathlonProduct, ProductModel } from './logic.ts'

const TENT_PARTS = 'https://www.decathlon.fr/tous-les-sports/camping/pieces-detachees-tentes'
const WATCH_COMPOSITION = 'Boîtier polymère renforcé · Lunette aluminium · Bracelet silicone'
const PACK_COMPOSITION = 'Tissu principal 100 % Polyester recyclé déperlant'

function singleSkuModel(
  id: string,
  colorLabel: string,
  colorToken: ProductModel['colorToken'],
  composition: string,
  imagePaths: readonly string[],
  sizeLabel: string,
  stores: number,
  price: number,
  previousPrice?: number,
  sparePartsUrl?: string,
): ProductModel {
  return {
    id,
    colorLabel,
    colorToken,
    composition,
    sparePartsUrl,
    images: decathlonImages(imagePaths),
    skus: buildSkus(`sku-${id}`, [[sizeLabel, stores]], price, true, previousPrice),
  }
}

const TENT_MODELS: readonly ProductModel[] = [
  singleSkuModel('8553542', 'blanc glacier', 'frost', 'Double toit 100 % Polyester Fresh & Black · Arceaux Fibre de verre', ['p192895/4f35515e457ceabdbc652deeb023ebc357f26bbb9b140289685e8960c3777a27/3-person-camping-tent-2-seconds-fresh-black-white.jpg', 'p2223200/k$4a6200cfb5445c138e0b519871fde686/roof-tent-mh500-fresh-black-2p-quechua-8642422.jpg'], '2 places (Fresh & Black)', 210, 109.99, undefined, TENT_PARTS),
  singleSkuModel('8553541', 'bleu nuit', 'smoke', 'Double toit 100 % Polyester · Arceaux Fibre de verre', ['p1259581/k$47977d533ae46915ab592bab64ec7153/tente-de-camping-2-seconds-verte-3-personnes.jpg'], '2 places (Classique)', 245, 59.99, undefined, TENT_PARTS),
]

const WATCH_MODELS: readonly ProductModel[] = [
  singleSkuModel('8732086', 'noir carbone', 'black', WATCH_COMPOSITION, ['p2330864/k$88f809c78fdef8647193bdca80fd47fc/gps-900-by-coros-smart-watch-black.jpg'], 'Boîtier 46 mm', 118, 199.99, 229.99),
  singleSkuModel('8732087', 'gris glacier', 'frost', WATCH_COMPOSITION, ['p2148212/k$0e2ad14c7bfe7bfc77218db475069d6e/sq/montre-connectee-gps-500-by-coros-noire.jpg'], 'Boîtier 46 mm', 84, 199.99, 229.99),
]

const PACK_MODELS: readonly ProductModel[] = [
  singleSkuModel('8529024', 'bleu ardoise', 'smoke', PACK_COMPOSITION, ['p2422523/k$8615ccb15a852254cc83cc6b8d4d1a95/mountain-walking-30-l-backpack-mh500-quechua-8786738.jpg'], '20 Litres', 290, 9.99),
  singleSkuModel('8529025', 'sable', 'sand', PACK_COMPOSITION, ['p2698734/k$ade742d4351cdf5d94e4080823360595/balo-hiking-30l-r%E1%BB%99ng-r%C3%A3i-nhi%E1%BB%81u-ng%C4%83n-nh-arpenaz-500-%C4%91en-quechua-8844394.jpg'], '20 Litres', 255, 9.99),
]

export const CATALOG_EXTRA: readonly DecathlonProduct[] = [
  createProduct({
    models: TENT_MODELS,
    accessories: ['Matelas gonflable Air Basic 120', 'Sac de couchage Arpenaz 10°', 'Lampe de camping BL100'],
    meta: ['tente', 'shelter', 'QUECHUA', 'Tente Quechua 2 Seconds 2 places Fresh & Black', 4.65, 2480, 'Garantie 3 ans · Pièces détachées et arceaux réparables en atelier'],
    copy: ['Se monte toute seule en quelques secondes, reste fraîche au soleil et garde 99 % d’obscurité pour dormir plus longtemps au camping.', 'Structure autoportante 2 places (120 × 210 cm, hauteur 102 cm), 2,9 kg, tissu multicouche Fresh & Black (99 % obscurité), vent 50 km/h Force 6 et imperméabilité 200 mm/h/m².', 'Tente pop-up pour 2 personnes qui s’ouvre toute seule. Garde le frais et le noir dedans même quand il fait soleil.'],
    specs: [['freshblack', 'Technologie Fresh & Black', 'Tissu multicouche réfléchissant limitant la chaleur intérieure avec 99 % d’obscurité mesurée en plein jour.'], ['resistance', 'Vent & Imperméabilité', 'Validée en soufflerie sur plateau tournant jusqu’à 50 km/h (Force 6) et imperméabilité testée sous 200 mm d’eau/heure/m².']],
    benefits: [['montage', 'Montage instantané', 'Structure autoportante 2 Seconds + repliage guidé.'], ['fraicheur', 'Fresh & Black', '99 % d’obscurité et chaleur réduite en été.'], ['meteo', 'Vent 50 km/h & pluie', 'Testée soufflerie Force 6 et 200 mm/h/m².']],
    jargon: [['Fresh & Black', 'Tissu spécial qui bloque la chaleur et la lumière du matin pour mieux dormir.'], ['Autoportante', 'La tente tient debout toute seule, tu peux la déplacer avant de planter les sardines.']],
    reviews: [['tent-exp', 'expert', 'Antoine · Bivouac festival', '4.7/5', 'Tenue au vent irréprochable en rafales et vraie baisse de température à 9h du matin grâce au Fresh & Black.'], ['tent-deb', 'debutant', 'Chloé · 1er camping', '4.6/5', 'Installée en 10 secondes chrono et on dort vraiment dans le noir complet le matin.']],
  }),
  createProduct({
    meta: ['montre', 'wearable', 'KIPRUN · COROS', 'Montre connectée GPS Kiprun 900 by Coros', 4.5, 520, 'Garantie 2 ans · Étanche 5 ATM (natation piscine & eau libre)'],
    models: WATCH_MODELS,
    copy: ['Suit tes courses, ton cœur et ton itinéraire GPS jusqu’à 35 heures sans recharger, avec une molette simple utilisable même sous la pluie.', 'Autonomie 35 h GPS complet / 80 h UltraMax / 30 jours montre, altimètre barométrique, cardio optique, puissance, VO2 Max, navigation trace + retour départ, synchro Coros & Strava.', 'Montre sportive légère avec GPS longue durée (35 heures). Mesure le cœur, la distance et te ramène au point de départ.'],
    reviews: [['watch-exp', 'expert', 'Nicolas · Ultra-trail 80 km', '4.6/5', 'Altimètre barométrique fiable, 35 h de GPS réel et molette rotative parfaite sous la pluie.'], ['watch-deb', 'debutant', 'Emma · 10 km & rando', '4.5/5', 'Je ne la recharge que toutes les 3 semaines et l’appli Coros est très claire.']],
    jargon: [['Altimètre barométrique', 'Capteur de pression qui mesure avec précision le dénivelé en montagne et en trail.'], ['Mode UltraMax 80 h', 'Mode économie de batterie qui prolonge le GPS pour les très longues sorties.'], ['Étanchéité 5 ATM', 'Tu peux nager avec en piscine ou en eau libre sans aucun risque.']],
    benefits: [['autonomie', 'Autonomie 35 h GPS', 'Jusqu’à 80 h en UltraMax et 30 jours en quotidien.'], ['capteurs', 'Altimètre & cardio', 'Dénivelé barométrique, VO2 Max et suivi de trace.'], ['molette', 'Molette rotative', 'Contrôle fiable avec gants ou sous la pluie.']],
    specs: [['batterie', 'Autonomie XXL & GPS', '35 heures en suivi GPS complet, 80 heures en mode UltraMax et jusqu’à 30 jours en montre connectée quotidienne.'], ['capteurs', 'Capteurs & Multisports', 'Altimètre barométrique, cardio optique au poignet, VO2 Max, étanchéité 5 ATM et profils running, trail, vélo, natation et triathlon.'], ['app', 'Écosystème Coros & Strava', 'Synchronisation instantanée avec Coros Training Hub / EvoLab et export automatique vers Strava.']],
    accessories: ['Bracelet silicone 22 mm interchangeable', 'Câble de charge magnétique USB', 'Ceinture cardio HRM Dual'],
  }),
  createProduct({
    reviews: [['pack-exp', 'expert', 'Romain · Rando journée', '4.8/5', '440 g réel, sangle poitrine appréciable et garantie 10 ans imbattable sous les 10 €.'], ['pack-deb', 'debutant', 'Inès · Fac & balades', '4.9/5', 'Mon PC 15 pouces rentre nickel et les deux poches gourde sur les côtés sont super pratiques.']],
    meta: ['sac', 'backpack', 'QUECHUA', 'Sac à dos randonnée Quechua NH Arpenaz 100 20L', 4.8, 8340, 'Garantie 10 ans · Coutures et fermetures garanties'],
    benefits: [['volume', '20 L · 5 poches', 'Compartiment PC 15" + 2 porte-gourdes latéraux.'], ['confort', 'Dos & bretelles moussés', 'Sangle de poitrine et poids plume de 440 g.'], ['durabilite', 'Garantie 10 ans', 'Tissu résistant à l’abrasion testé en labo.']],
    copy: ['Léger (440 g), pratique pour la rando à la journée comme pour les cours : 5 poches dont un compartiment ordinateur 15 pouces et 2 porte-gourdes.', 'Volume 20 L (46 × 20 × 25 cm), poids à vide 440 g, 5 poches (compartiment PC 15"), dos moussé bi-pads + sangle poitrine, tissu déperlant testé abrasion, garantie 10 ans.', 'Sac à dos léger de 20 litres pour la randonnée ou tous les jours. 5 poches pratiques, dos confortable et garanti 10 ans.'],
    accessories: ['Housse de pluie 20-35 L', 'Gourde inox Quechua 0,8 L', 'Poche à eau 2 L'],
    specs: [['rangement', '5 Poches & PC 15"', 'Grand compartiment principal 20 L, poche séparatrice ordinateur 15 pouces, poches zippées sécurisées et 2 porte-gourdes.'], ['portage', 'Portage & Résistance', '440 g à vide, dos moussé 2 pads, sangle poitrine, tissu déperlant testé à l’abrasion et garanti 10 ans.']],
    jargon: [['Tissu déperlant', 'L’eau glisse sur le sac sous une petite averse (prévoir une housse sous grosse pluie).'], ['Dos bi-pads', 'Deux coussins en mousse dans le dos qui laissent passer l’air pour moins transpirer.']],
    models: PACK_MODELS,
  }),
]
