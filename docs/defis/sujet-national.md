# Sujet national 2018 : « L'assistance numérique d'un explorateur en conditions extrêmes »

## Liens

| Quoi | Lien |
|---|---|
| Site (application web, visitable sans installation) | https://ndi2026.picokeebs.fr/ |
| Dépôt | https://github.com/CapyNDI2025/NDI2026 |
| Version terminal (même application) | `curl -sL --max-time 10 https://ndi2026.picokeebs.fr/` |

## L'histoire de Léa

Le sujet s'inspire de Stéphane Lévin, resté 121 jours seul dans le désert du Namib, avec un robot-mule 4x4 « QrX16 » et un petit robot « CH2019 » qui surveille le camp. Toute l'application raconte une même histoire, sur chaque écran et dans le terminal :

- **Léa Martin** (compte `lea.martin`) est au **jour 47** de sa traversée du Namib. Elle porte au poignet la montre **NamibPulse X1** et voyage avec le robot-mule **QrX16**. Le robot **CH2019** garde le périmètre du camp.
- Le QG central **Star Command** veille sur elle : **Camille Durand** l'administre, **Sacha Morel** est chef de mission.
- L'expédition recrute : **Noé Petit** attend la validation de sa demande d'accès, et **Inès Roux** est en pause, parce que sa balise GPS est en rupture.

Le compte choisi sur `/acces` (sans mot de passe) devient l'identité de tout l'onglet : la barre commune affiche qui est connecté, et l'accueil `/` s'adapte. Léa retrouve sa traversée (« Jour 47 dans le Namib : votre check-list et votre paquetage vous attendent »), Camille ouvre Star Command, Noé suit sa demande, et un visiteur non connecté est invité à choisir un compte de démo.

Depuis la vague J, l'accueil montre un héros sans plaque, le registre des comptes de démo et une carte avec la commande du terminal. Sur `/voyage`, la journée est un chemin de nœuds plats avec une check-list à filets. Star Command (`/hq`) est une salle de contrôle : télémétrie, journal des relevés, équipe en tableau.

`/voyage` exige un compte d'expédition actif. Sans compte, la page propose « Créer mon compte d'expédition » (vers `/acces`) et « Explorer en démo avec Léa Martin », qui connecte l'onglet sur Léa. Un compte en attente, en pause ou fermé voit son état et un lien vers son dossier.

## Les trois axes du sujet et l'écran qui répond à chacun

| Axe du sujet | Écran | Ce que fait l'application |
|---|---|---|
| **1. Check-list, planification, suivi** : protocoles, entretien du matériel, maintenance du camp, vérification du paquetage et de son état opérationnel avant une sortie | **`/voyage`** | La journée de Léa est un chemin de 6 étapes à débloquer dans l'ordre : Camp, Sac 4x4, Dune Est, Cagnard, Cap Erg, Hélisurface. La check-list du camp couvre les panneaux solaires, l'éolienne et le périmètre CH2019. Celle du sac couvre les gourdes, les rations, la connectique et la trousse de secours ; une jauge pèse le sac et passe au rouge au-delà de la limite. La batterie du matériel connecté est affichée (montre, radio satellite, robot QrX16). On choisit ensuite la sortie (Recon 3 h ou Raid 4 j). « VALIDER » refuse une étape incomplète et dit ce qui manque. À l'arrivée, un bilan donne la distance, le pic de pouls et l'eau bue |
| **2. Cockpit numérique portable** : taille smartphone, environnement, position, itinéraire, météo, alertes (orage, serpent) | **`/voyage`** (bandeau) et **`/montre`** | Un bandeau permanent en haut de `/voyage` affiche le pouls, l'eau, l'énergie, la température et l'état d'alerte, et un appui ouvre la montre. L'étape Cap Erg donne le cap, la position GPS et la température (valeurs simulées). Elle déclenche aussi une alerte orage ou vipère (détectée par CH2019), avec la consigne en plein écran puis la confirmation de mise à l'abri. L'interface est pensée pour un téléphone |
| **3. Télé-assistance vie** : vérifier automatiquement l'activité et la vigilance, avec le minimum d'intervention humaine, et prévenir le QG Star Command | **`/montre`** et **`/hq`** | La montre NamibPulse X1 recalcule les constantes chaque seconde et alerte au-delà d'un seuil : pouls au-dessus de 130 BPM, eau sous 30 %, énergie sous 25 %. Si Léa ne bouge plus, elle lui demande « Tout va bien ? » puis envoie un SOS avec sa position. Star Command (`/hq`) voit, dans un autre onglet du même navigateur, le pouls, le tracé ECG, les constantes, la progression, les alertes de la montre et l'équipe d'expédition. Détails : [ctrl-alt-lab.md](ctrl-alt-lab.md) |

L'accueil **`/`** relie le tout. Il reprend le schéma de la page 2 du sujet, « L'explorateur connecté » : énergie, santé, habitat, alimentation, sécurité et eau, reliés à la silhouette de l'explorateur. Chaque pictogramme y porte une valeur en direct (batteries, BPM, tâches du camp, réserves, vigilance, eau). L'accueil affiche aussi un journal de bord et les axes du sujet, avec une tuile par écran.

**Interopérabilité dans un monde connecté** : santé (la montre), habitat et énergie (panneaux, éolienne, batteries), sécurité (vipère, orage, immobilité), télécoms (radio satellite ; la version terminal joue la liaison satellite bas débit) et robots (QrX16, CH2019).

Les autres écrans prolongent l'histoire :

- `/acces` gère les comptes des membres de l'expédition, de la demande d'accès à la fermeture du compte ([jour1-dernier-jour.md](jour1-dernier-jour.md)) ;
- `/decathlon` présente l'équipement de l'expédition, relié au paquetage de Léa ([decathlon-cameleon.md](decathlon-cameleon.md)) ;
- le terminal sert le même cockpit en texte ([curl-moi-ca.md](curl-moi-ca.md)) ;
- `/log` montre ce que chaque mise en ligne a apporté. Il est réservé à l'administration du QG (Camille Durand) : les autres comptes voient « Se connecter au QG ».

## L'ergonomie en fatigue extrême

Le sujet insiste : la vigilance de l'explorateur baisse, et l'assistance doit rester utilisable en fatigue extrême.

- **Une seule chose à la fois** : une seule étape affichée, avec un seul bouton de validation. La mascotte QrX16 donne la prochaine action en une phrase (`getPulseMascot`).
- **De grandes cibles** : boutons d'action d'au moins 52 px de haut, cases de check-list de 58 px, nœuds du chemin de 78 px.
- **Pas de fausse manœuvre** : « Tout va bien ? » se confirme en glissant le doigt (`SlideToConfirm`), pas d'un simple appui qu'un geste involontaire pourrait déclencher.
- **Des alertes qu'on ne rate pas** : consigne en plein écran, bip et vibration si l'appareil le permet, et un équivalent texte annoncé aux lecteurs d'écran.
- **Sons et raccourcis partout** : le bandeau commun de chaque écran porte le bouton « Sons » (une préférence pour tout l'onglet, suivie aussi par les alertes de `/montre` et `/voyage`) et l'aide « Raccourcis clavier » (`?`). `g` puis une lettre ouvre un écran : `g c` cockpit, `g v` voyage, `g m` montre, `g q` QG, `g a` accès, `g e` équipement, `g j` journal.
- **Plein soleil** : palette claire et contrastée, contraste AA.
- **Le mode fatigue** (`src/features/comfort/`, bouton « Mode fatigue » dans l'en-tête de `/acces` et des écrans du cockpit) agrandit l'interface, impose des cibles d'au moins 44 px, passe le texte secondaire en pleine couleur et coupe toutes les animations. Le choix est gardé dans le navigateur.
- **Mouvement maîtrisé** : avec `prefers-reduced-motion`, comme en mode fatigue, les animations s'arrêtent (tracé ECG, battement du cœur, animations de l'accueil). Chaque animation a un équivalent texte.

## Choix techniques

- Application web React 19 et TypeScript, multi-plateforme : elle tourne dans n'importe quel navigateur récent, sur téléphone comme sur ordinateur.
- Le cockpit de Léa (`/voyage`, `/montre`, `/hq`) tourne entièrement dans le navigateur, état partagé entre les onglets (`src/lib/tab-sync.ts`) : une fois la page chargée, il ne dépend plus du serveur. Les comptes (`/acces`) et le terminal passent par un serveur Node 22 sans dépendance npm, avec SQLite et un flux temps réel SSE.
- Qualité : voir [tps-toyota.md](tps-toyota.md).
