# Défi « Description Produit Caméléon » (Decathlon Digital) : README détaillé

## Liens

| Quoi | Lien |
|---|---|
| Page en ligne | https://ndi2026.picokeebs.fr/decathlon |
| Dépôt | https://github.com/CapyNDI2025/NDI2026 |
| Code | `src/features/decathlon/` |
| Données fournies par Decathlon | https://github.com/Weamix/nuit_info_2026_decathlon_smart_description (`chaussettes.json`, `velo.json`) |

## L'intégration dans le sujet national

NamibPulse est l'assistance numérique de Léa Martin, une exploratrice au jour 47 de sa traversée du Namib (sujet national 2018). Avant chaque sortie, l'explorateur doit vérifier son paquetage : c'est l'axe 1 du sujet. La fiche Decathlon est l'**équipement** de cette expédition. Elle s'ouvre par l'onglet « Équipement » de la barre commune du cockpit, et un badge « Expédition Namib » indique, sur chaque fiche, où se porte l'article (pieds, vélo, tête, bivouac, poignet, dos).

**Lien avec le paquetage de Léa** (PR #170, `feat/pack-decathlon-gear`, fusionnée) : sur `/voyage`, l'article « Gourdes » du paquetage porte un lien « Voir la fiche équipement ». Ce lien ouvre :

```
/decathlon?article=sac&paquetage=water
```

La page présélectionne l'article demandé (`?article=`, `gearLink.ts`). Un bandeau « Dans le paquetage de Léa — jour 47 » rappelle si l'objet est déjà dans le sac, avec un lien « Retour au paquetage de Léa ». Un seul objet du paquetage est relié pour l'instant, gourdes vers sac : c'est le seul rapprochement que le texte du catalogue justifie, puisque le sac NH Arpenaz 100 a deux porte-gourdes et propose la gourde en accessoire (`PACK_GEAR` dans `src/features/namib-pulse/gear.ts`). Un article inconnu dans l'adresse ramène aux chaussettes.

**Lien avec la montre de Léa** (PR #192) : la fiche de la montre Kiprun 900 (`/decathlon?article=montre`) affiche un encart « Léa porte la NamibPulse X1 dans le Namib » et un bouton « Essayer la NamibPulse X1 en démo », qui ouvre `/montre`. En retour, la carte « Ton voyage aujourd’hui » de `/montre` mène à `/voyage` (« Reprendre le parcours ») et à cette fiche (« Voir la fiche équipement partenaire »).

**Articles imaginaires de l'expédition** (`catalogExpedition.ts`). Le catalogue compte aussi quatre articles inventés pour l'histoire. Chacun porte la mention « Article imaginaire de l’expédition · non vendu, non livré » et un lien vers l'écran de NamibPulse qui le concerne :

| Article | Lien |
|---|---|
| Land Cruiser de ravitaillement du QG, livré avec son andon | « Voir le tableau andon du QG » (`/hq`) |
| Housse anti-sable pour robot-mule QrX16 | « Retrouver QrX16 sur le voyage » (`/voyage`) |
| Bracelet de rechange pour NamibPulse X1, 22 mm | « Ouvrir la NamibPulse X1 » (`/montre`) |
| Gourde Jidoka 0,75 L, arrêt sur défaut | « Voir l’alerte « Gourde vide » de la montre » (`/montre`) |

Depuis la vague J, la fiche va jusqu'aux bords de l'écran, sans feuille posée sur le fond de nuit, et l'article affiché reste dans l'adresse (`?article=`).

La page garde son identité Decathlon : l'orange de la marque en couleur d'accent, et les photos officielles servies par `contents.mediadecathlon.com`.

## D'où viennent les données

Vérification faite le 4/12 en comparant les deux fichiers JSON du dépôt Weamix au code.

- **Chaussettes et vélo gravel : données recopiées du JSON fourni.** `catalogCore.ts` reprend les valeurs de `chaussettes.json` (supermodel 300219) et de `velo.json` (supermodel 342976) : les identifiants des modèles (`8795952`, `8795951`, `962376` ; `8766974`), les chemins des photos, les prix (3,99 € ; 1 149,99 € au lieu de 1 349,99 €), les coloris (blanc ultra, noir fumé, noir ; beige crème), la note et le nombre d'avis (4,76 sur 6 927 ; 4,46 sur 137), la composition des chaussettes, leur impact carbone (1,45 kg CO₂e), leurs trois bénéfices (« résistance au frottement », « limitation des irritations », « maintien du produit ») et la fonctionnalité « La bouclette », ainsi que les composants du vélo (SRAM Apex 1x12, cadre aluminium 6061, pneus Hutchinson Touareg 45 mm).
- **Le JSON n'est pas chargé à l'exécution.** Les valeurs utiles sont transcrites en TypeScript typé (`createProduct`, `ProductSeed`), ce qui permet de les tester et de les compléter.
- **Ce que l'équipe a rédigé** : les deux discours (débutant et expert), le résumé « lecture épurée », le glossaire, les accessoires et les avis nominatifs. Le JSON ne donne, pour les avis, que la note moyenne et le nombre d'avis.
- **Les quatre autres produits ne viennent pas du JSON**, qui n'en contient que deux. Le casque Van Rysel RoadR 500 (`catalogCore.ts`), la tente Quechua 2 Seconds, la montre Kiprun 900 by Coros et le sac Quechua NH Arpenaz 100 20 L (`catalogExtra.ts`) ont été ajoutés par l'équipe, comme le défi y invite (« libres de l'enrichir ou d'y ajouter d'autres équipements Decathlon »), avec des photos du CDN Decathlon.

## Niveau 1 : interface à géométrie variable

Chaque produit a un **type** (`ProductKind` dans `logic.ts`) : `essential` (chaussettes), `technical` (vélo), `headgear` (casque), `shelter` (tente), `wearable` (montre), `backpack` (sac). La page le porte en `data-layout`, et le type pilote la mise en page.

| | Chaussettes (`essential`) | Vélo gravel (`technical`) |
|---|---|---|
| Choix de taille | « Pointure » (35/38, 39/42, 43/46) | « Taille / Version » de XS à XXL, la taille conseillée marquée ★ |
| Module propre | « Quantité de lots » : prix recalculé pour N lots de 3 paires (`computePackPrice`) | « Guide des tailles intelligent » : taille du cycliste en cm, taille du cadre conseillée (`recommendBikeSize`) |
| Fiche technique | Un seul bloc (la bouclette) | « Fiches techniques officielles » en onglets (`role="tablist"`) : transmission, cadre et fourche, freins et pneus |
| Prix | Prix du lot | Prix barré et pourcentage de remise (`computeDiscountPercent`) |

Au-delà du contenu, la forme change aussi. `buildVisualTheme` (`logic.ts`) donne à chaque type une zone portée (`data-wear-zone`), un profil de formes (`data-shape` : formes souples pour les pieds, angulaires pour le vélo, dôme pour la tête, tente pour le bivouac, circulaires pour le poignet, verticales pour le dos), une place pour la photo (`data-media-placement`) et une ambiance tirée du coloris choisi (`data-surface-mood`). Fichiers : `DecathlonPage.tsx`, `DecathlonPage.module.css`, `DecathlonControls.tsx` (`VariantControls`), `DecathlonModules.tsx`.

## Niveau 2 : créativité UX et écosystème sportif

- **Guide des tailles intelligent** (vélo) : la taille du cycliste sélectionne d'elle-même la taille de cadre conseillée (`recommendBikeSize`, `handleHeightChange`).
- **Lots** (chaussettes) : le prix et le nombre de paires suivent le nombre de lots.
- **« Écosystème, réparabilité & impact »** (`SecondaryModules`) : l'impact carbone quand le JSON le donne, le lien « Pièces détachées & atelier Decathlon » (vélo), et les accessoires contextuels de chaque article (par exemple la sacoche de bikepacking et le kit de réparation tubeless pour le vélo, les chaussures de tennis pour les chaussettes).
- **Garantie et réparabilité** affichées par produit (cadre garanti à vie pour le vélo, arceaux réparables en atelier pour la tente, garantie de 10 ans pour le sac).
- **Disponibilité** : nombre de magasins par taille, ou « Voir disponibilité magasin » si l'article n'est pas vendu en ligne.
- **Recherche** dans le catalogue (« Rechercher un produit », insensible aux accents, `filterCatalog`).

- **Seconde vie** du gravel et des chaussettes (`SecondLifePanel`, PR #185) : « Seconde vie du gravel : entretenir, réparer, transmettre » (entretien, stockage, notice, pièces référencées, atelier, reprise ou occasion) et « Seconde vie des chaussettes : faire durer, puis recycler ». Chaque conseil indique sa source : la fiche Decathlon ou le service en magasin.
- **Géométrie et cotes par taille** du gravel (`GravelGeometry`, PR #185) : un tableau par taille, la ligne de la taille choisie marquée « taille choisie ». Potence, cintre, manivelles, tige de selle et poids viennent de la fiche Van Rysel. La géométrie du cadre n'est pas dans le JSON : ses valeurs sont indicatives, et la page le dit.

## Niveau 3 : accessibilité augmentée

- **« Lecture épurée »** (`readingMode = 'easy'`) : un résumé court remplace le discours, le glossaire s'affiche et la mise en page se calme (`shapeProfile: 'calm'`, photo en tête, colonne plus étroite, interlignage de 1,85 et lettres un peu plus espacées). C'est le mode anti-surcharge cognitive.
- **« Écouter »** : synthèse vocale de la fiche en français (`speechSynthesis` du navigateur, `speakText` dans `DecathlonPage.tsx`) ; un second appui l'arrête.
- **« Glossaire simplifié »** : chaque terme technique avec son explication en mots simples (`jargon`).
- **Sémantique** : vrais boutons, onglets avec `role="tab"` et `aria-selected`, champs nommés (`aria-label="Rechercher un produit"`, `aria-label="Taille du cycliste en cm"`), groupes nommés (« Contrôles Caméléon Decathlon », « Angles du produit »), photos numérotées (« Photo 1 sur 4 »), icônes décoratives en `aria-hidden`.
- **Taille du texte et interligne** (`TypographyControls`, PR #185) : « Réduire » et « Agrandir la taille du texte » vont de 100 % à 130 % par pas de 15 %. « Interligne aéré » s'active à part. Le réglage est mémorisé dans le navigateur (`localStorage`).
- **Non fait** : pas de test automatique de la navigation au clavier sur cette page.

## Niveau 4 : personnalisation et IA contextuelle

- **Niveau débutant ou expert** : le même article change de discours (`buildAdaptedCopy`). Le débutant lit les bénéfices (« des freins à disques rassurants sous la pluie »), l'expert lit la fiche (« groupe SRAM Apex mécanique 1x12 (40T / cassette 11-44) »).
- **Tri des avis selon le niveau** : « Avis priorisés (Débutant) » ou « (Expert) » placent d'abord les avis écrits par des pratiquants du même niveau (`prioritizeReviews`).
- **« Simplifier le texte »** (`aiSimplifier.ts`) : chaque appui simplifie d'un cran (ado de 14 ans, enfant de 8 ans, tout-petit de 3 ans, puis un clin d'œil « bébé »), et « Remettre normal » revient au texte d'origine.
  - Si le navigateur propose une IA intégrée (API `LanguageModel`, par exemple Gemini Nano dans Chrome), le discours est réécrit par ce modèle, **sur l'appareil**.
  - Sinon, un **moteur local** remplace le jargon par des mots simples (« tubeless-ready » devient « montables sans chambre à air »), avec des règles de plus en plus simples à chaque cran. Les titres et les libellés de la page suivent le même cran.
  - Aucune API LLM distante n'est appelée, et aucune clé n'est nécessaire.

## Qualité

- La logique est dans des fonctions pures (`logic.ts`, `aiSimplifier.ts`, `catalog*.ts`), séparée des composants.
- Les tests sont colocalisés : `logic.test.ts`, `aiSimplifier.test.ts`, `catalog.test.ts`, `catalogCore.test.ts`, `DecathlonPage.test.tsx`, `DecathlonControls.test.tsx`, `DecathlonModules.test.tsx`.
- La couverture est mesurée par Vitest et envoyée à SonarCloud avec le reste du dépôt (voir [tps-toyota.md](tps-toyota.md)).
