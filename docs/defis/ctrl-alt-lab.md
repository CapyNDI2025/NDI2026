# Défi « Ctrl+Alt+Lab » (myDiL) : rendu

## Lien

**https://pixelpostmortem-hq.tail2479d8.ts.net:10000/montre**, à ouvrir à côté de **https://pixelpostmortem-hq.tail2479d8.ts.net:10000/hq** (Star Command) dans un autre onglet du même navigateur.

## Texte de présentation (2 à 3 phrases)

> La NamibPulse X1 est la montre connectée que l'exploratrice Léa Martin porte au poignet dans le Namib : chaque seconde, elle recalcule son pouls, son hydratation et son énergie, qui baissent plus vite pendant l'effort. Au-delà d'un seuil (pouls au-dessus de 130 BPM, eau sous 30 %, énergie sous 25 %), elle affiche la consigne et transmet l'alerte au QG Star Command (`/hq`) ; si Léa ne bouge plus, elle lui demande « Tout va bien ? » et, sans réponse en 15 secondes, envoie un SOS avec sa position. Le panneau « Simuler un dépassement » déclenche chacune de ces réactions d'un seul appui.

## Fiche d'identité de l'objet

| | |
|---|---|
| **Nom** | NamibPulse X1 |
| **Type** | Montre connectée de survie |
| **Où on la porte** | Au poignet de l'explorateur (sous-titre de l'écran : « Au poignet de Léa, jour 47 ») |
| **Ce qu'elle mesure** | Pouls (BPM), hydratation (%), énergie (%) et vigilance (%). Elle affiche aussi la température ambiante et le cap |
| **Pourquoi elle est utile au regard du sujet** | C'est l'axe 3 du sujet national, la **télé-assistance vie** : vérifier automatiquement l'activité et la vigilance de l'explorateur, avec le minimum d'intervention humaine, et prévenir le QG central « Star Command ». Seul et épuisé, l'explorateur ne surveille plus ses constantes : la montre le fait pour lui, lui dit quoi faire, et alerte le QG s'il ne répond plus |
| **Lien avec le reste du site** | Ses valeurs alimentent le bandeau cockpit de `/voyage` et la vue Star Command de `/hq` ; les étapes d'effort de la journée de Léa ne se valident qu'avec des constantes revenues dans le vert |

## Ce que montre `/montre`

- **Le cadran** (`WatchFace.tsx`) : pouls en BPM, anneaux d'eau et d'énergie, température et cap. Les couleurs suivent les seuils (vert, ambre, rouge), et un lecteur d'écran lit une phrase qui résume le tout (`describeVitals`).
- **La légende** : eau, énergie et vigilance en pourcentage.
- **« Simuler un dépassement »** : un bouton par seuil, avec le seuil écrit dessous.
- **« Alertes transmises au QG »** : les alertes envoyées à Star Command, avec leur heure (heure de Namibie) et la mention « simulée » si elles viennent du bouton.
- **« Journal de la montre »** : les 6 derniers événements.

La page se met à jour seule, chaque seconde.

## La simulation

Code : `src/features/namib-pulse/simulation.ts` (`tickWatchSimulation`, `nextWatchValues`), recalculé une fois par seconde par `useNamibPulse.ts`. Aucun tirage aléatoire : les mêmes conditions donnent toujours les mêmes courbes.

- **Pouls** : il tend vers 75 BPM au repos et vers 102 BPM pendant l'effort (étapes Dune Est, Cagnard et Cap Erg), en rattrapant 15 % de l'écart chaque seconde, avec une petite oscillation sinusoïdale. La respiration guidée le fait redescendre de 7 BPM par seconde. Au-dessus de 130 BPM, il reste entre 132 et 165 tant que rien n'est fait.
- **Eau et énergie** : elles baissent de 0,18 et 0,12 point par seconde au repos, et de 0,35 et 0,25 pendant l'effort. Boire (500 ml en 4 s) ou manger une ration les fait remonter. Sans rien toucher, l'eau franchit donc d'elle-même le seuil des 30 %.
- **Vigilance** : elle remonte avec la respiration guidée et tombe à 25 % quand une immobilité est détectée.

## Seuils et réactions

Seuils définis dans `src/features/namib-pulse/vitals.ts` (`ALERT_THRESHOLDS`), lus par la simulation, les boutons et les alertes :

| Bouton de « Simuler un dépassement » | Seuil | Réaction de la montre | Retour au vert |
|---|---|---|---|
| « Pouls qui s'emballe » | au-dessus de 130 BPM | Alerte « Pouls critique (> 130 BPM) » : « Activez la respiration guidée pour redescendre sous 100 BPM. » | Pouls sous 100 BPM |
| « Gourde vide » | eau sous 30 % | Alerte « Hydratation critique (< 30 %) » : « Buvez 500 ml immédiatement pour remonter dans le vert. » | Eau à 50 % ou plus |
| « Coup de fatigue » | énergie sous 25 % | Alerte « Énergie critique (< 25 %) » : « Prenez une ration énergétique avant de poursuivre. » | Énergie à 45 % ou plus |
| « Plus de mouvement » | 15 s sans bouger | Plein écran « Tout va bien ? » (« Immobilité détectée par NamibPulse X1 ») avec un compte à rebours de 15 s. On répond en glissant le doigt, pas d'un simple appui. Sans réponse : « SOS TRANSMIS AU QG » avec la position GPS | Glisser pour confirmer |

Les mêmes réactions se produisent sans le bouton quand la simulation franchit un seuil d'elle-même. Les gestes qui ramènent dans le vert (respirer, boire, manger) sont sur `/voyage`, dans la journée de Léa. Le bip et la vibration accompagnent l'alerte si l'appareil le permet.

## L'alerte transmise au QG en direct (PR #165)

- À chaque nouveau dépassement du pouls, de l'eau ou de l'énergie, la montre publie une alerte : constante, valeur, seuil, heure et origine (simulée ou non). L'immobilité ne passe pas par cette carte : elle se traduit par le compte à rebours, puis par le SOS. Code : `src/features/namib-pulse/alerts/watch-alert.ts` (`detectWatchAlert`) et `channel.ts`.
- Star Command (`/hq`) la reçoit **aussitôt**, sans recharger, dans la carte « Alertes de Léa » (`HqWatchAlerts.tsx`), annoncée aux lecteurs d'écran.
- La montre garde les 5 dernières alertes : un QG ouvert après coup les voit quand même.
- **Portée réelle** : la transmission passe par `BroadcastChannel` et `localStorage`, donc entre les onglets **d'un même navigateur**. C'est un jumeau numérique sans serveur. Il n'y a pas de liaison réseau entre deux appareils.
- Le SOS d'immobilité et toutes les constantes passent par l'état partagé de NamibPulse (`src/lib/tab-sync.ts`) : `/hq` affiche le même pouls, le même tracé ECG et « SOS TRANSMIS ».

## Démonstration en 30 secondes

1. Ouvrir `/montre` et `/hq` dans deux onglets côte à côte.
2. Sur `/montre`, appuyer sur « Pouls qui s'emballe » : le cadran passe au rouge, la consigne s'affiche, et « Alertes de Léa » s'allume sur `/hq`.
3. Appuyer sur « Plus de mouvement », puis laisser passer 15 s : « SOS TRANSMIS » apparaît des deux côtés. On peut aussi glisser pour confirmer que tout va bien.

## Accessibilité

- Chaque alerte a un équivalent texte (`role="alert"`) : rien ne passe par la couleur seule.
- Avec `prefers-reduced-motion`, le tracé ECG et le battement du cœur s'arrêtent.
- Les boutons sont de vrais `<button>`, utilisables au clavier.

## Fichiers et tests

`src/features/namib-pulse/` : `components/WatchTwinView.tsx`, `components/WatchFace.tsx`, `components/LifeAlerts.tsx`, `simulation.ts`, `vitals.ts`, `alerts/` ; chaque fichier a son test colocalisé.

> **En revue, non fusionné au moment de la rédaction** : la branche `feat/watch-credible-signals` ajoute au pouls une variabilité à graine (respiration, dérive, bruit du capteur, sans `Math.random`) et une température qui suit le cycle jour/nuit du Namib. La section « La simulation » ci-dessus décrit `main` sans cette branche.
