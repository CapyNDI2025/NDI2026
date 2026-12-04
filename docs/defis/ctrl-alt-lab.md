# Défi « Ctrl+Alt+Lab » (myDiL) : rendu

## Lien

**https://ndi2026.picokeebs.fr/montre**, à ouvrir à côté de **https://ndi2026.picokeebs.fr/hq** (Star Command) dans un autre onglet du même navigateur.

## Texte de présentation (2 à 3 phrases)

> La NamibPulse X1 est la montre connectée que l'exploratrice Léa Martin porte au poignet dans le Namib : chaque seconde, elle recalcule son pouls, son hydratation, son énergie et la température de l'air, sur des courbes continues qui suivent l'effort et le jour du désert. Au-delà d'un seuil (pouls au-dessus de 130 BPM, eau sous 30 %, énergie sous 25 %, plus de mouvement), elle affiche la consigne et transmet l'alerte au QG Star Command (`/hq`) ; sans réponse à « Tout va bien ? » en 15 secondes, elle envoie un SOS avec sa position. Le bouton « Simuler un dépassement » déclenche la réaction d'un seul appui, et quatre boutons rejouent chaque seuil.

## Fiche d'identité de l'objet

| | |
|---|---|
| **Nom** | NamibPulse X1 |
| **Type** | Montre connectée de survie |
| **Où on la porte** | Au poignet de l'explorateur (sous-titre de l'écran : « Au poignet de Léa, jour 47 ») |
| **Ce qu'elle mesure** | Pouls (BPM), hydratation (%), énergie (%), vigilance (%), mouvement (immobilité) et température de l'air (°C). Elle affiche aussi le cap |
| **Pourquoi elle est utile au regard du sujet** | C'est l'axe 3 du sujet national, la **télé-assistance vie** : vérifier automatiquement l'activité et la vigilance de l'explorateur, avec le minimum d'intervention humaine, et prévenir le QG central « Star Command ». Seul et épuisé, l'explorateur ne surveille plus ses constantes : la montre le fait pour lui, lui dit quoi faire, et alerte le QG s'il ne répond plus |
| **Lien avec le reste du site** | Ses valeurs alimentent le bandeau cockpit de `/voyage` et la vue Star Command de `/hq` ; les étapes d'effort de la journée de Léa ne se valident qu'avec des constantes revenues dans le vert. La carte « Ton voyage aujourd’hui » mène à `/voyage` et à la fiche de la montre partenaire sur `/decathlon` |

## Ce que montre `/montre`

- **Le cadran** (`WatchFace.tsx`) : pouls en BPM, anneaux d'eau et d'énergie, température et cap. Les couleurs suivent les seuils (vert, ambre, rouge), et un lecteur d'écran lit une phrase qui résume le tout (`describeVitals`).
- **La légende** : eau, énergie et vigilance en pourcentage.
- **« Simuler un dépassement »** : un bouton principal au libellé exact « Simuler un dépassement » (il fait s'emballer le pouls, le cas le plus parlant pour le QG), puis un bouton par seuil, avec le seuil écrit dessous.
- **« Alertes transmises au QG »** : les alertes envoyées à Star Command, avec leur heure (heure de Namibie) et la mention « simulée » si elles viennent du bouton.
- **« Journal de la montre »** : les 6 derniers événements.
- **« Ton voyage aujourd’hui »** (`TripStatsCard.tsx`) : jour, distance, étapes faites, poids du sac et prochaine étape, lus dans le même état que `/voyage`. Deux boutons : « Reprendre le parcours » (`/voyage`) et « Voir la fiche équipement partenaire » (`/decathlon?article=montre`, la Kiprun 900). Cette fiche renvoie à `/montre` par « Essayer la NamibPulse X1 en démo ».

La page se met à jour seule, chaque seconde. Depuis la vague J, le cadran est dans un boîtier, entouré de panneaux en fiche technique, avec un seul bouton plein. Sur téléphone, le panneau « Simuler un dépassement » suit le cadran.

## La simulation

Code : `src/features/namib-pulse/simulation.ts` (`tickWatchSimulation`, `nextWatchValues`) et `sensors.ts`, recalculés une fois par seconde par `useNamibPulse.ts`. Le bruit vient d'un générateur à graine (`WATCH_SEED`, mulberry32), jamais de `Math.random` : la même graine rejoue toujours la même série.

- **Pouls** : il tend vers 75 BPM au repos et vers 102 BPM pendant l'effort (étapes Dune Est, Cagnard et Cap Erg), en rattrapant 15 % de l'écart chaque seconde. S'y ajoute une variabilité naturelle d'au plus ±1,5 BPM : arythmie respiratoire (cycle de 4 s), lente dérive nerveuse et bruit du capteur optique (`pulseVariability`). La respiration guidée le fait redescendre de 7 BPM par seconde. Au-dessus de 130 BPM, il se stabilise autour de 144 BPM, entre 132 et 165, tant que Léa ne respire pas.
- **Eau et énergie** : elles baissent de 0,18 et 0,12 point par seconde au repos, et de 0,35 et 0,25 pendant l'effort. Boire (500 ml en 4 s) ou manger une ration les fait remonter. Sans rien toucher, l'eau franchit donc d'elle-même le seuil des 30 %.
- **Vigilance** : elle remonte avec la respiration guidée et tombe à 25 % quand une immobilité est détectée.
- **Température de l'air** : elle suit le cycle d'une journée de décembre dans le Namib, de 16 °C à l'aube (5 h) à 43 °C à 14 h, à l'heure de Namibie, plus une dérive météo d'environ ±1 °C et ±0,4 °C de bruit du thermomètre (`ambientTempC`).
- **Jauges** : les pourcentages sont arrondis vers le bas. Une eau à 29,9 % s'affiche 29 %, jamais 30 %, pour ne pas paraître dans le vert alors que le seuil est franchi.

## Seuils et réactions

Seuils définis dans `src/features/namib-pulse/vitals.ts` (`ALERT_THRESHOLDS`), lus par la simulation, les boutons et les alertes :

| Bouton du panneau | Seuil | Réaction de la montre | Retour au vert |
|---|---|---|---|
| « Simuler un dépassement » (principal) ou « Pouls qui s'emballe » | au-dessus de 130 BPM | Alerte « Pouls critique (> 130 BPM) » : « Activez la respiration guidée pour redescendre sous 100 BPM. » | Pouls sous 100 BPM |
| « Gourde vide » | eau sous 30 % | Alerte « Hydratation critique (< 30 %) » : « Buvez 500 ml immédiatement pour remonter dans le vert. » | Eau à 50 % ou plus |
| « Coup de fatigue » | énergie sous 25 % | Alerte « Énergie critique (< 25 %) » : « Prenez une ration énergétique avant de poursuivre. » | Énergie à 45 % ou plus |
| « Plus de mouvement » | 15 s sans bouger | Plein écran « Tout va bien ? » (« Immobilité détectée par NamibPulse X1 ») avec un compte à rebours de 15 s. On répond en glissant le doigt, pas d'un simple appui. Sans réponse : « SOS TRANSMIS AU QG » avec la position GPS | Glisser pour confirmer |

Les mêmes réactions se produisent sans le bouton quand la simulation franchit un seuil d'elle-même. Les gestes qui ramènent dans le vert (respirer, boire, manger) sont sur `/voyage`, dans la journée de Léa. Le bip suit la préférence « Sons » du bandeau commun. Le bip et la vibration accompagnent l'alerte si l'appareil le permet.

## L'alerte transmise au QG en direct (PR #165)

- À chaque nouveau dépassement, la montre publie une alerte : constante, valeur, seuil, heure et origine (simulée ou non). L'immobilité est transmise elle aussi, dès le début du compte à rebours : « Plus de mouvement, SOS dans 15 s sans réponse ». Code : `src/features/namib-pulse/alerts/watch-alert.ts` (`detectWatchAlert`) et `channel.ts`.
- Star Command (`/hq`) la reçoit **aussitôt**, sans recharger, dans la carte « Alertes de Léa » (`HqWatchAlerts.tsx`), annoncée aux lecteurs d'écran.
- La montre garde les 5 dernières alertes : un QG ouvert après coup les voit quand même.
- **Portée réelle** : la transmission passe par `BroadcastChannel` et `localStorage`, donc entre les onglets **d'un même navigateur**. C'est un jumeau numérique sans serveur. Il n'y a pas de liaison réseau entre deux appareils.
- Le SOS d'immobilité et toutes les constantes passent par l'état partagé de NamibPulse (`src/lib/tab-sync.ts`) : `/hq` affiche le même pouls, le même tracé ECG et « SOS TRANSMIS ».

## Démonstration en 30 secondes

1. Ouvrir `/montre` et `/hq` dans deux onglets côte à côte.
2. Sur `/montre`, appuyer sur « Simuler un dépassement » : le cadran passe au rouge, la consigne s'affiche, et « Alertes de Léa » s'allume sur `/hq`.
3. Appuyer sur « Plus de mouvement », puis laisser passer 15 s : « SOS TRANSMIS » apparaît des deux côtés. On peut aussi glisser pour confirmer que tout va bien.

## Accessibilité

- Chaque alerte a un équivalent texte (`role="alert"`) : rien ne passe par la couleur seule.
- Avec `prefers-reduced-motion`, le tracé ECG et le battement du cœur s'arrêtent.
- Les boutons sont de vrais `<button>`, utilisables au clavier.

## Fichiers et tests

`src/features/namib-pulse/` : `components/WatchTwinView.tsx`, `components/WatchFace.tsx`, `components/LifeAlerts.tsx`, `simulation.ts`, `sensors.ts`, `vitals.ts`, `alerts/` ; chaque fichier a son test colocalisé.

