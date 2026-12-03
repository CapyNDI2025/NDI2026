import type { DecathlonProduct } from './logic.ts'

export const CATALOG_CORE: readonly DecathlonProduct[] = [
  {
    id: 'chaussettes',
    kind: 'essential',
    brand: 'DECATHLON · ARTENGO',
    name: 'Chaussettes de sport hautes RS 100',
    rating: 4.76,
    reviewCount: 6927,
    guarantee: 'Garantie 1 an',
    beginnerPitch:
      'Idéales pour démarrer le tennis ou le sport en salle sans ampoules : coton doux majoritaire, renforts sous le pied et lot économique de 3 paires.',
    expertPitch:
      '79 % coton peigné, 18 % polyester, 2 % polyamide, 1 % élasthanne. Bouclette haute densité talon/pointe/métatarse et bande élastique mi-pied.',
    easySummary:
      'Chaussettes confortables vendues par lot de 3 paires. Douces en coton, renforcées au talon pour durer plus longtemps.',
    carbon: { total: 1.45, use: 0.44, transport: 0.038, endOfLife: 0.014 },
    jargon: [
      { term: 'Bouclette', plain: 'Tissu plus épais et moelleux sous le talon et les orteils pour absorber les frottements.' },
      { term: 'Élasthanne 1 %', plain: 'Fibre souple qui évite que la chaussette ne glisse dans la chaussure.' },
    ],
    benefits: [
      { id: 'frottement', label: 'Résistance au frottement', detail: 'Talon et pointe renforcés pour durer.' },
      { id: 'irritations', label: 'Limitation des irritations', detail: 'Renfort en bouclette douce sous le pied.' },
      { id: 'maintien', label: 'Maintien du produit', detail: 'Bande élastique au milieu du pied.' },
    ],
    specs: [
      {
        id: 'bouclette',
        title: 'La bouclette',
        body: 'Au niveau de la bouclette, le tissu est plus épais sous le talon et les orteils pour plus de résistance et de confort.',
      },
    ],
    accessories: ['Chaussures tennis TS160', 'Tube 3 balles Artengo TB160', 'Poignet éponge'],
    reviews: [
      {
        id: 'sock-deb',
        level: 'debutant',
        author: 'Camille · Tennis loisir',
        score: '5/5',
        text: 'Très confortables dès la première séance, pas d’ampoules et le lot de 3 tient bien au lavage.',
      },
      {
        id: 'sock-exp',
        level: 'expert',
        author: 'Thomas · 4 séances/sem.',
        score: '4/5',
        text: 'Bon maintien en appuis latéraux grâce à la bande médio-pied, excellent rapport coût/résistance.',
      },
    ],
    models: [
      {
        id: '8795952',
        colorLabel: 'blanc ultra',
        colorToken: 'frost',
        composition: '79 % Coton, 18 % Polyester, 2 % Polyamide, 1 % Élasthanne',
        images: ['https://contents.mediadecathlon.com/p3061753/k$337c55202eef5213970d0dc3e895112f/picture.jpg'],
        skus: [
          { id: 's-bu-35', size: '35/38', price: 3.99, online: true, stores: 264 },
          { id: 's-bu-39', size: '39/42', price: 3.99, online: true, stores: 264 },
          { id: 's-bu-43', size: '43/46', price: 3.99, online: true, stores: 266 },
        ],
      },
      {
        id: '8795951',
        colorLabel: 'noir fumé',
        colorToken: 'smoke',
        composition: '79 % Coton, 18 % Polyester, 2 % Polyamide, 1 % Élasthanne',
        images: ['https://contents.mediadecathlon.com/p3061813/k$7a76e90bdc221cbf07d7ff142c671258/picture.jpg'],
        skus: [
          { id: 's-nf-35', size: '35/38', price: 3.99, online: true, stores: 8 },
          { id: 's-nf-39', size: '39/42', price: 3.99, online: true, stores: 6 },
          { id: 's-nf-43', size: '43/46', price: 3.99, online: true, stores: 10 },
        ],
      },
      {
        id: '962376',
        colorLabel: 'noir',
        colorToken: 'black',
        composition: '79 % Coton, 18 % Polyester, 2 % Polyamide, 1 % Élasthanne',
        images: ['https://contents.mediadecathlon.com/p1789916/k$72113458523d23bcc008f6c2f662d1d0/picture.jpg'],
        skus: [
          { id: 's-bk-35', size: '35/38', price: 3.0, online: false, stores: 0 },
          { id: 's-bk-39', size: '39/42', price: 3.0, online: false, stores: 0 },
          { id: 's-bk-43', size: '43/46', price: 3.0, online: false, stores: 0 },
        ],
      },
    ],
  },
  {
    id: 'velo',
    kind: 'technical',
    brand: 'VAN RYSEL',
    name: 'Vélo gravel SRAM Apex 1x12v, GRVL AF Beige',
    rating: 4.46,
    reviewCount: 137,
    guarantee: 'Cadre garanti à vie · Fourche carbone 5 ans · Composants 2 ans',
    beginnerPitch:
      'Un seul plateau très simple à gérer, des freins à disques rassurants sous la pluie et des pneus larges de 45 mm pour passer de la route aux chemins.',
    expertPitch:
      'Cadre Aluminium 6061, fourche carbone, groupe SRAM Apex mécanique 1x12 (40T / cassette 11-44), freinage hydraulique à disques et pneus Hutchinson Touareg 45 mm tubeless-ready.',
    easySummary:
      'Vélo polyvalent pour la route et les chemins. 12 vitesses simples sur un seul levier, freins puissants et cadre garanti à vie.',
    jargon: [
      { term: 'SRAM Apex 1x12', plain: 'Un seul levier pour 12 vitesses : impossible de croiser la chaîne ou de se tromper.' },
      { term: 'Freinage hydraulique', plain: 'Freins puissants et progressifs avec très peu d’effort sur les doigts, même sous la pluie.' },
      { term: 'Tubeless-ready 45 mm', plain: 'Pneus larges confortables que l’on peut monter sans chambre à air pour éviter les crevaisons.' },
    ],
    benefits: [
      { id: 'vitesses', label: '12 vitesses SRAM Apex', detail: 'Mono-plateau 40T, cassette 11/44.' },
      { id: 'freinage', label: 'Freinage hydraulique', detail: 'Disques puissants par tous les temps.' },
      { id: 'confort', label: 'Pneus 45 mm offroad', detail: 'Stabilité sur gravier et pistes.' },
    ],
    specs: [
      {
        id: 'transmission',
        title: 'Transmission SRAM Apex 1x12',
        body: 'Transmission SRAM Apex 1x12 vitesses avec mono-plateau 40 dents et cassette 11-44 pour grimper chargé en bikepacking sans dérailleur avant.',
      },
      {
        id: 'cadre',
        title: 'Cadre Alu & Fourche Carbone',
        body: 'Cadre aluminium 6061 confortable à géométrie endurance associé à une fourche carbone qui filtre les vibrations des chemins.',
      },
      {
        id: 'freins',
        title: 'Freinage Hydraulique & Pneus',
        body: 'Freinage hydraulique à disques fiable sous la pluie et pneus Hutchinson Touareg 45 mm tubeless-ready.',
      },
    ],
    accessories: ['Sacoche bikepacking 4 L', 'Kit réparation tubeless + mini-pompe', 'Éclairage USB avant/arrière'],
    reviews: [
      { id: 'bike-deb', level: 'debutant', author: 'Léo · 1er gravel', score: '5/5', text: 'Position rassurante et le mono-plateau évite de réfléchir dans les côtes.' },
      { id: 'bike-exp', level: 'expert', author: 'Marc · Bikepacking 120 km', score: '4.5/5', text: 'Étagement 40T / 11-44 cohérent, fourche carbone filtrante et dégagement 45 mm appréciable.' },
    ],
    models: [
      {
        id: '8766974',
        colorLabel: 'beige crème',
        colorToken: 'sand',
        composition: 'Cadre 100 % Aluminium 6061 · Fourche Carbone',
        sparePartsUrl: 'https://www.decathlon.fr/tous-les-sports/velo-route/pieces-detachees-velo',
        images: ['https://contents.mediadecathlon.com/p2833332/k$59cd136a58efffe050be170c2b7f0cf5/picture.jpg'],
        skus: [
          { id: 'v-xs', size: 'XS', price: 1149.99, previousPrice: 1349.99, online: true, stores: 2 },
          { id: 'v-s', size: 'S', price: 1149.99, previousPrice: 1349.99, online: true, stores: 1 },
          { id: 'v-m', size: 'M', price: 1149.99, previousPrice: 1349.99, online: true, stores: 6 },
          { id: 'v-l', size: 'L', price: 1149.99, previousPrice: 1349.99, online: true, stores: 18 },
          { id: 'v-xl', size: 'XL', price: 1149.99, previousPrice: 1349.99, online: true, stores: 6 },
          { id: 'v-xxl', size: 'XXL', price: 1149.99, previousPrice: 1349.99, online: true, stores: 0 },
        ],
      },
    ],
  },
  {
    id: 'casque',
    kind: 'headgear',
    brand: 'VAN RYSEL',
    name: 'Casque vélo route Van Rysel RoadR 500',
    rating: 4.8,
    reviewCount: 4120,
    guarantee: 'Garantie 2 ans · Norme EN 1078',
    beginnerPitch:
      'Léger (275 g), bien aéré et simple à régler grâce à sa molette arrière. Compatible avec un éclairage LED ViooClip et une queue de cheval.',
    expertPitch:
      'Construction In-Mold EPS compacte de 275 g en taille M, canaux de ventilation internes continus, réglage occipital turn-ring et fixation ViooClip.',
    easySummary:
      'Casque de vélo léger et aéré. Se règle en un tour de molette derrière la tête pour rouler protégé.',
    jargon: [
      { term: 'In-Mold EPS', plain: 'Coque externe et mousse protectrice fusionnées pour rester solide et très léger.' },
      { term: 'Réglage occipital', plain: 'Petite molette à l’arrière qui ajuste le casque pile à la taille de ta tête.' },
    ],
    benefits: [
      { id: 'poids', label: 'Légèreté 275 g', detail: 'Se fait oublier même sur longues sorties.' },
      { id: 'ventilation', label: 'Ventilation interne', detail: 'Flux d’air continu pour éviter la surchauffe.' },
      { id: 'visibilite', label: 'Compatible ViooClip', detail: 'Clip éclairage LED à l’arrière.' },
    ],
    specs: [
      { id: 'coque', title: 'Construction In-Mold', body: 'Coque polycarbonate fusionnée sur mousse EPS compacte (275 g en M) avec canaux de ventilation internes.' },
      { id: 'reglage', title: 'Réglage Occipital', body: 'Système turn-ring précis à l’arrière, pensé pour laisser passer une queue de cheval.' },
    ],
    accessories: ['Éclairage LED ViooClip', 'Lunettes vélo RoadR 500', 'Sous-casque thermique hiver'],
    reviews: [
      { id: 'helm-exp', level: 'expert', author: 'Julien · Cyclosportive', score: '5/5', text: 'Ventilation efficace en montée estivale, 275 g vérifiés et maintien turn-ring stable.' },
      { id: 'helm-deb', level: 'debutant', author: 'Sarah · Vélotaf', score: '4.8/5', text: 'Super confortable, léger et la molette derrière permet de l’ajuster en 2 secondes.' },
    ],
    models: [
      {
        id: '8529383',
        colorLabel: 'blanc ultra',
        colorToken: 'frost',
        composition: 'Coque Polycarbonate · Mousse 100 % EPS',
        images: [],
        skus: [
          { id: 'c-bu-m', size: 'M (55-59 cm)', price: 44.99, online: true, stores: 185 },
          { id: 'c-bu-l', size: 'L (59-62 cm)', price: 44.99, online: true, stores: 162 },
        ],
      },
      {
        id: '8529384',
        colorLabel: 'jaune acide',
        colorToken: 'volt',
        composition: 'Coque Polycarbonate · Mousse 100 % EPS',
        images: [],
        skus: [
          { id: 'c-ja-m', size: 'M (55-59 cm)', price: 44.99, online: true, stores: 94 },
          { id: 'c-ja-l', size: 'L (59-62 cm)', price: 44.99, online: true, stores: 78 },
        ],
      },
    ],
  },
]
