import type {
  CarbonBreakdown,
  DecathlonProduct,
  ExpertiseLevel,
  ProductId,
  ProductKind,
  ProductModel,
  ProductSku,
} from './logic.ts'

export const DECATHLON_MEDIA_BASE = 'https://contents.mediadecathlon.com/'

const SOCK_COMPOSITION = '79 % Coton, 18 % Polyester, 2 % Polyamide, 1 % Élasthanne'
const HELMET_COMPOSITION = 'Coque Polycarbonate · Mousse 100 % EPS'

export function decathlonImages(paths: readonly string[]): readonly string[] {
  return paths.map((path) => `${DECATHLON_MEDIA_BASE}${path}`)
}

export function buildSkus(
  prefix: string,
  entries: readonly (readonly [string, number])[],
  price: number,
  online: boolean,
  previousPrice?: number,
): readonly ProductSku[] {
  return entries.map(([size, stores]) => ({
    id: `${prefix}-${size}`,
    size,
    price,
    previousPrice,
    online,
    stores,
  }))
}

export interface ProductSeed {
  readonly meta: readonly [ProductId, ProductKind, string, string, number, number, string]
  readonly copy: readonly [string, string, string]
  readonly jargon: readonly (readonly [string, string])[]
  readonly benefits: readonly (readonly [string, string, string])[]
  readonly specs: readonly (readonly [string, string, string])[]
  readonly accessories: readonly string[]
  readonly reviews: readonly (readonly [string, ExpertiseLevel, string, string, string])[]
  readonly models: readonly ProductModel[]
  readonly carbon?: CarbonBreakdown
  readonly imaginary?: boolean
}

export function createProduct(seed: ProductSeed): DecathlonProduct {
  const [id, kind, brand, name, rating, reviewCount, guarantee] = seed.meta
  const [beginnerPitch, expertPitch, easySummary] = seed.copy
  return {
    id,
    kind,
    brand,
    name,
    rating,
    reviewCount,
    guarantee,
    beginnerPitch,
    expertPitch,
    easySummary,
    carbon: seed.carbon,
    imaginary: seed.imaginary,
    jargon: seed.jargon.map(([term, plain]) => ({ term, plain })),
    benefits: seed.benefits.map(([bId, label, detail]) => ({ id: bId, label, detail })),
    specs: seed.specs.map(([sId, title, body]) => ({ id: sId, title, body })),
    accessories: seed.accessories,
    reviews: seed.reviews.map(([rId, level, author, score, text]) => ({ id: rId, level, author, score, text })),
    models: seed.models,
  }
}

function sockModel(
  id: string,
  colorLabel: string,
  colorToken: ProductModel['colorToken'],
  imagePaths: readonly string[],
  price: number,
  online: boolean,
  stores: readonly [number, number, number],
): ProductModel {
  return {
    id,
    colorLabel,
    colorToken,
    composition: SOCK_COMPOSITION,
    images: decathlonImages(imagePaths),
    skus: buildSkus(`s-${id}`, [['35/38', stores[0]], ['39/42', stores[1]], ['43/46', stores[2]]], price, online),
  }
}

export const CATALOG_CORE: readonly DecathlonProduct[] = [
  createProduct({
    meta: ['chaussettes', 'essential', 'DECATHLON · ARTENGO', 'Chaussettes de sport hautes RS 100', 4.76, 6927, 'Garantie 1 an'],
    copy: [
      'Idéales pour démarrer le tennis ou le sport en salle sans ampoules : coton doux majoritaire, renforts sous le pied et lot économique de 3 paires.',
      '79 % coton peigné, 18 % polyester, 2 % polyamide, 1 % élasthanne. Bouclette haute densité talon/pointe/métatarse et bande élastique mi-pied.',
      'Chaussettes confortables vendues par lot de 3 paires. Douces en coton, renforcées au talon pour durer plus longtemps.',
    ],
    carbon: { total: 1.45, use: 0.44, transport: 0.038, endOfLife: 0.014 },
    jargon: [['Bouclette', 'Tissu plus épais et moelleux sous le talon et les orteils pour absorber les frottements.'], ['Élasthanne 1 %', 'Fibre souple qui évite que la chaussette ne glisse dans la chaussure.']],
    benefits: [['frottement', 'Résistance au frottement', 'Talon et pointe renforcés pour durer.'], ['irritations', 'Limitation des irritations', 'Renfort en bouclette douce sous le pied.'], ['maintien', 'Maintien du produit', 'Bande élastique au milieu du pied.']],
    specs: [['bouclette', 'La bouclette', 'Au niveau de la bouclette, le tissu est plus épais sous le talon et les orteils pour plus de résistance et de confort.']],
    accessories: ['Chaussures tennis TS160', 'Tube 3 balles Artengo TB160', 'Poignet éponge'],
    reviews: [['sock-deb', 'debutant', 'Camille · Tennis loisir', '5/5', 'Très confortables dès la première séance, pas d’ampoules et le lot de 3 tient bien au lavage.'], ['sock-exp', 'expert', 'Thomas · 4 séances/sem.', '4/5', 'Bon maintien en appuis latéraux grâce à la bande médio-pied, excellent rapport coût/résistance.']],
    models: [
      sockModel('8795952', 'blanc ultra', 'frost', ['p3061753/k$337c55202eef5213970d0dc3e895112f/picture.jpg', 'p3061852/k$7c21bf222a216c6839ad5ac065030eeb/picture.jpg', 'p3061770/k$038af16c7bf26be67714812be453b5c7/picture.jpg'], 3.99, true, [264, 264, 266]),
      sockModel('8795951', 'noir fumé', 'smoke', ['p3061813/k$7a76e90bdc221cbf07d7ff142c671258/picture.jpg', 'p3061887/k$bfe72e902f8593a206c497919e289ce5/picture.jpg'], 3.99, true, [8, 6, 10]),
      sockModel('962376', 'noir', 'black', ['p1789916/k$72113458523d23bcc008f6c2f662d1d0/picture.jpg', 'p1789917/k$1eb095420977406e495ee8aea94f603b/picture.jpg'], 3.0, false, [0, 0, 0]),
    ],
  }),
  createProduct({
    meta: ['velo', 'technical', 'VAN RYSEL', 'Vélo gravel SRAM Apex 1x12v, GRVL AF Beige', 4.46, 137, 'Cadre garanti à vie · Fourche carbone 5 ans · Composants 2 ans'],
    copy: [
      'Un seul plateau très simple à gérer, des freins à disques rassurants sous la pluie et des pneus larges de 45 mm pour passer de la route aux chemins.',
      'Cadre Aluminium 6061, fourche carbone, groupe SRAM Apex mécanique 1x12 (40T / cassette 11-44), freinage hydraulique à disques et pneus Hutchinson Touareg 45 mm tubeless-ready.',
      'Vélo polyvalent pour la route et les chemins. 12 vitesses simples sur un seul levier, freins puissants et cadre garanti à vie.',
    ],
    jargon: [['SRAM Apex 1x12', 'Un seul levier pour 12 vitesses : impossible de croiser la chaîne ou de se tromper.'], ['Freinage hydraulique', 'Freins puissants et progressifs avec très peu d’effort sur les doigts, même sous la pluie.'], ['Tubeless-ready 45 mm', 'Pneus larges confortables que l’on peut monter sans chambre à air pour éviter les crevaisons.']],
    benefits: [['vitesses', '12 vitesses SRAM Apex', 'Mono-plateau 40T, cassette 11/44.'], ['freinage', 'Freinage hydraulique', 'Disques puissants par tous les temps.'], ['confort', 'Pneus 45 mm offroad', 'Stabilité sur gravier et pistes.']],
    specs: [['transmission', 'Transmission SRAM Apex 1x12', 'Transmission SRAM Apex 1x12 vitesses avec mono-plateau 40 dents et cassette 11-44 pour grimper chargé en bikepacking sans dérailleur avant.'], ['cadre', 'Cadre Alu & Fourche Carbone', 'Cadre aluminium 6061 confortable à géométrie endurance associé à une fourche carbone qui filtre les vibrations des chemins.'], ['freins', 'Freinage Hydraulique & Pneus', 'Freinage hydraulique à disques fiable sous la pluie et pneus Hutchinson Touareg 45 mm tubeless-ready.']],
    accessories: ['Sacoche bikepacking 4 L', 'Kit réparation tubeless + mini-pompe', 'Éclairage USB avant/arrière'],
    reviews: [['bike-deb', 'debutant', 'Léo · 1er gravel', '5/5', 'Position rassurante et le mono-plateau évite de réfléchir dans les côtes.'], ['bike-exp', 'expert', 'Marc · Bikepacking 120 km', '4.5/5', 'Étagement 40T / 11-44 cohérent, fourche carbone filtrante et dégagement 45 mm appréciable.']],
    models: [{
      id: '8766974',
      colorLabel: 'beige crème',
      colorToken: 'sand',
      composition: 'Cadre 100 % Aluminium 6061 · Fourche Carbone',
      sparePartsUrl: 'https://www.decathlon.fr/tous-les-sports/velo-route/pieces-detachees-velo',
      images: decathlonImages([
        'p2833332/k$59cd136a58efffe050be170c2b7f0cf5/picture.jpg',
        'p2833331/k$f5ef35addde65d7de48ad00880ffde2c/picture.jpg',
        'p2877357/k$67b380a41bedc86ce3468a57332bdad8/picture.jpg',
        'p2833329/k$b3389eb6940f293fbe4f558634065153/picture.jpg',
      ]),
      skus: buildSkus('v', [['XS', 2], ['S', 1], ['M', 6], ['L', 18], ['XL', 6], ['XXL', 0]], 1149.99, true, 1349.99),
    }],
  }),
  createProduct({
    meta: ['casque', 'headgear', 'VAN RYSEL', 'Casque vélo route Van Rysel RoadR 500', 4.8, 4120, 'Garantie 2 ans · Norme EN 1078'],
    copy: [
      'Léger (275 g), bien aéré et simple à régler grâce à sa molette arrière. Compatible avec un éclairage LED ViooClip et une queue de cheval.',
      'Construction In-Mold EPS compacte de 275 g en taille M, canaux de ventilation internes continus, réglage occipital turn-ring et fixation ViooClip.',
      'Casque de vélo léger et aéré. Se règle en un tour de molette derrière la tête pour rouler protégé.',
    ],
    jargon: [['In-Mold EPS', 'Coque externe et mousse protectrice fusionnées pour rester solide et très léger.'], ['Réglage occipital', 'Petite molette à l’arrière qui ajuste le casque pile à la taille de ta tête.']],
    benefits: [['poids', 'Légèreté 275 g', 'Se fait oublier même sur longues sorties.'], ['ventilation', 'Ventilation interne', 'Flux d’air continu pour éviter la surchauffe.'], ['visibilite', 'Compatible ViooClip', 'Clip éclairage LED à l’arrière.']],
    specs: [['coque', 'Construction In-Mold', 'Coque polycarbonate fusionnée sur mousse EPS compacte (275 g en M) avec canaux de ventilation internes.'], ['reglage', 'Réglage Occipital', 'Système turn-ring précis à l’arrière, pensé pour laisser passer une queue de cheval.']],
    accessories: ['Éclairage LED ViooClip', 'Lunettes vélo RoadR 500', 'Sous-casque thermique hiver'],
    reviews: [['helm-exp', 'expert', 'Julien · Cyclosportive', '5/5', 'Ventilation efficace en montée estivale, 275 g vérifiés et maintien turn-ring stable.'], ['helm-deb', 'debutant', 'Sarah · Vélotaf', '4.8/5', 'Super confortable, léger et la molette derrière permet de l’ajuster en 2 secondes.']],
    models: [
      { id: '8529383', colorLabel: 'blanc ultra', colorToken: 'frost', composition: HELMET_COMPOSITION, images: decathlonImages(['p2153477/k$018b60aee25239b6de7f79573db5790a/sq/casque-velo-route-roadr-500-mips-noir.jpg']), skus: buildSkus('c-bu', [['M (55-59 cm)', 185], ['L (59-62 cm)', 162]], 44.99, true) },
      { id: '8529384', colorLabel: 'jaune acide', colorToken: 'volt', composition: HELMET_COMPOSITION, images: decathlonImages(['p2183738/k$a99872cd38d31d133ffbe351040f568c/450x450/ROCKRIDER%20CASQUE%20VTT%20EXPL%20500%20JAUNE%20LTD.webp']), skus: buildSkus('c-ja', [['M (55-59 cm)', 94], ['L (59-62 cm)', 78]], 44.99, true) },
    ],
  }),
]
