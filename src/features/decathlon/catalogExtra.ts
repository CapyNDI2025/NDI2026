import type { DecathlonProduct } from './logic.ts'

export const CATALOG_EXTRA: readonly DecathlonProduct[] = [
  {
    id: 'tente',
    kind: 'shelter',
    brand: 'QUECHUA',
    name: 'Tente Quechua 2 Seconds 2 places Fresh & Black',
    rating: 4.65,
    reviewCount: 2480,
    guarantee: 'Garantie 3 ans · Pièces détachées et arceaux réparables en atelier',
    beginnerPitch:
      'Se monte toute seule en quelques secondes, reste fraîche au soleil et garde 99 % d’obscurité pour dormir plus longtemps au camping.',
    expertPitch:
      'Structure autoportante 2 places (120 × 210 cm, hauteur 102 cm), 2,9 kg, tissu multicouche Fresh & Black (99 % obscurité), vent 50 km/h Force 6 et imperméabilité 200 mm/h/m².',
    easySummary:
      'Tente pop-up pour 2 personnes qui s’ouvre toute seule. Garde le frais et le noir dedans même quand il fait soleil.',
    jargon: [
      { term: 'Fresh & Black', plain: 'Tissu spécial qui bloque la chaleur et la lumière du matin pour mieux dormir.' },
      { term: 'Autoportante', plain: 'La tente tient debout toute seule, tu peux la déplacer avant de planter les sardines.' },
    ],
    benefits: [
      { id: 'montage', label: 'Montage instantané', detail: 'Structure autoportante 2 Seconds + repliage guidé.' },
      { id: 'fraicheur', label: 'Fresh & Black', detail: '99 % d’obscurité et chaleur réduite en été.' },
      { id: 'meteo', label: 'Vent 50 km/h & pluie', detail: 'Testée soufflerie Force 6 et 200 mm/h/m².' },
    ],
    specs: [
      { id: 'freshblack', title: 'Technologie Fresh & Black', body: 'Tissu multicouche réfléchissant limitant la chaleur intérieure avec 99 % d’obscurité mesurée en plein jour.' },
      { id: 'resistance', title: 'Vent & Imperméabilité', body: 'Validée en soufflerie sur plateau tournant jusqu’à 50 km/h (Force 6) et imperméabilité testée sous 200 mm d’eau/heure/m².' },
    ],
    accessories: ['Matelas gonflable Air Basic 120', 'Sac de couchage Arpenaz 10°', 'Lampe de camping BL100'],
    reviews: [
      { id: 'tent-exp', level: 'expert', author: 'Antoine · Bivouac festival', score: '4.7/5', text: 'Tenue au vent irréprochable en rafales et vraie baisse de température à 9h du matin grâce au Fresh & Black.' },
      { id: 'tent-deb', level: 'debutant', author: 'Chloé · 1er camping', score: '4.6/5', text: 'Installée en 10 secondes chrono et on dort vraiment dans le noir complet le matin.' },
    ],
    models: [
      {
        id: '8553542',
        colorLabel: 'blanc glacier',
        colorToken: 'frost',
        composition: 'Double toit 100 % Polyester Fresh & Black · Arceaux Fibre de verre',
        sparePartsUrl: 'https://www.decathlon.fr/tous-les-sports/camping/pieces-detachees-tentes',
        images: [],
        skus: [{ id: 't-fb-2p', size: '2 places (Fresh & Black)', price: 109.99, online: true, stores: 210 }],
      },
      {
        id: '8553541',
        colorLabel: 'bleu nuit',
        colorToken: 'smoke',
        composition: 'Double toit 100 % Polyester · Arceaux Fibre de verre',
        sparePartsUrl: 'https://www.decathlon.fr/tous-les-sports/camping/pieces-detachees-tentes',
        images: [],
        skus: [{ id: 't-cl-2p', size: '2 places (Classique)', price: 59.99, online: true, stores: 245 }],
      },
    ],
  },
  {
    id: 'montre',
    kind: 'wearable',
    brand: 'KIPRUN · COROS',
    name: 'Montre connectée GPS Kiprun 900 by Coros',
    rating: 4.5,
    reviewCount: 520,
    guarantee: 'Garantie 2 ans · Étanche 5 ATM (natation piscine & eau libre)',
    beginnerPitch:
      'Suit tes courses, ton cœur et ton itinéraire GPS jusqu’à 35 heures sans recharger, avec une molette simple utilisable même sous la pluie.',
    expertPitch:
      'Autonomie 35 h GPS complet / 80 h UltraMax / 30 jours montre, altimètre barométrique, cardio optique, puissance, VO2 Max, navigation trace + retour départ, synchro Coros & Strava.',
    easySummary:
      'Montre sportive légère avec GPS longue durée (35 heures). Mesure le cœur, la distance et te ramène au point de départ.',
    jargon: [
      { term: 'Altimètre barométrique', plain: 'Capteur de pression qui mesure avec précision le dénivelé en montagne et en trail.' },
      { term: 'Mode UltraMax 80 h', plain: 'Mode économie de batterie qui prolonge le GPS pour les très longues sorties.' },
      { term: 'Étanchéité 5 ATM', plain: 'Tu peux nager avec en piscine ou en eau libre sans aucun risque.' },
    ],
    benefits: [
      { id: 'autonomie', label: 'Autonomie 35 h GPS', detail: 'Jusqu’à 80 h en UltraMax et 30 jours en quotidien.' },
      { id: 'capteurs', label: 'Altimètre & cardio', detail: 'Dénivelé barométrique, VO2 Max et suivi de trace.' },
      { id: 'molette', label: 'Molette rotative', detail: 'Contrôle fiable avec gants ou sous la pluie.' },
    ],
    specs: [
      { id: 'batterie', title: 'Autonomie XXL & GPS', body: '35 heures en suivi GPS complet, 80 heures en mode UltraMax et jusqu’à 30 jours en montre connectée quotidienne.' },
      { id: 'capteurs', title: 'Capteurs & Multisports', body: 'Altimètre barométrique, cardio optique au poignet, VO2 Max, étanchéité 5 ATM et profils running, trail, vélo, natation et triathlon.' },
      { id: 'app', title: 'Écosystème Coros & Strava', body: 'Synchronisation instantanée avec Coros Training Hub / EvoLab et export automatique vers Strava.' },
    ],
    accessories: ['Bracelet silicone 22 mm interchangeable', 'Câble de charge magnétique USB', 'Ceinture cardio HRM Dual'],
    reviews: [
      { id: 'watch-exp', level: 'expert', author: 'Nicolas · Ultra-trail 80 km', score: '4.6/5', text: 'Altimètre barométrique fiable, 35 h de GPS réel et molette rotative parfaite sous la pluie.' },
      { id: 'watch-deb', level: 'debutant', author: 'Emma · 10 km & rando', score: '4.5/5', text: 'Je ne la recharge que toutes les 3 semaines et l’appli Coros est très claire.' },
    ],
    models: [
      {
        id: '8732086',
        colorLabel: 'noir carbone',
        colorToken: 'black',
        composition: 'Boîtier polymère renforcé · Lunette aluminium · Bracelet silicone',
        images: [],
        skus: [{ id: 'm-nc-u', size: 'Boîtier 46 mm', price: 199.99, previousPrice: 229.99, online: true, stores: 118 }],
      },
      {
        id: '8732087',
        colorLabel: 'gris glacier',
        colorToken: 'frost',
        composition: 'Boîtier polymère renforcé · Lunette aluminium · Bracelet silicone',
        images: [],
        skus: [{ id: 'm-gg-u', size: 'Boîtier 46 mm', price: 199.99, previousPrice: 229.99, online: true, stores: 84 }],
      },
    ],
  },
  {
    id: 'sac',
    kind: 'backpack',
    brand: 'QUECHUA',
    name: 'Sac à dos randonnée Quechua NH Arpenaz 100 20L',
    rating: 4.8,
    reviewCount: 8340,
    guarantee: 'Garantie 10 ans · Coutures et fermetures garanties',
    beginnerPitch:
      'Léger (440 g), pratique pour la rando à la journée comme pour les cours : 5 poches dont un compartiment ordinateur 15 pouces et 2 porte-gourdes.',
    expertPitch:
      'Volume 20 L (46 × 20 × 25 cm), poids à vide 440 g, 5 poches (compartiment PC 15"), dos moussé bi-pads + sangle poitrine, tissu déperlant testé abrasion, garantie 10 ans.',
    easySummary:
      'Sac à dos léger de 20 litres pour la randonnée ou tous les jours. 5 poches pratiques, dos confortable et garanti 10 ans.',
    jargon: [
      { term: 'Tissu déperlant', plain: 'L’eau glisse sur le sac sous une petite averse (prévoir une housse sous grosse pluie).' },
      { term: 'Dos bi-pads', plain: 'Deux coussins en mousse dans le dos qui laissent passer l’air pour moins transpirer.' },
    ],
    benefits: [
      { id: 'volume', label: '20 L · 5 poches', detail: 'Compartiment PC 15" + 2 porte-gourdes latéraux.' },
      { id: 'confort', label: 'Dos & bretelles moussés', detail: 'Sangle de poitrine et poids plume de 440 g.' },
      { id: 'durabilite', label: 'Garantie 10 ans', detail: 'Tissu résistant à l’abrasion testé en labo.' },
    ],
    specs: [
      { id: 'rangement', title: '5 Poches & PC 15"', body: 'Grand compartiment principal 20 L, poche séparatrice ordinateur 15 pouces, poches zippées sécurisées et 2 porte-gourdes.' },
      { id: 'portage', title: 'Portage & Résistance', body: '440 g à vide, dos moussé 2 pads, sangle poitrine, tissu déperlant testé à l’abrasion et garanti 10 ans.' },
    ],
    accessories: ['Housse de pluie 20-35 L', 'Gourde inox Quechua 0,8 L', 'Poche à eau 2 L'],
    reviews: [
      { id: 'pack-exp', level: 'expert', author: 'Romain · Rando journée', score: '4.8/5', text: '440 g réel, sangle poitrine appréciable et garantie 10 ans imbattable sous les 10 €.' },
      { id: 'pack-deb', level: 'debutant', author: 'Inès · Fac & balades', score: '4.9/5', text: 'Mon PC 15 pouces rentre nickel et les deux poches gourde sur les côtés sont super pratiques.' },
    ],
    models: [
      {
        id: '8529024',
        colorLabel: 'bleu ardoise',
        colorToken: 'smoke',
        composition: 'Tissu principal 100 % Polyester recyclé déperlant',
        images: [],
        skus: [{ id: 'p-ba-20', size: '20 Litres', price: 9.99, online: true, stores: 290 }],
      },
      {
        id: '8529025',
        colorLabel: 'sable',
        colorToken: 'sand',
        composition: 'Tissu principal 100 % Polyester recyclé déperlant',
        images: [],
        skus: [{ id: 'p-sa-20', size: '20 Litres', price: 9.99, online: true, stores: 255 }],
      },
    ],
  },
]
