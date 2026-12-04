# NamibPulse — Nuit de l'Info 2026

L'assistance numérique d'un explorateur en conditions extrêmes (sujet national 2018), par l'équipe **Capybariste X Carre VIP**. Le dépôt est construit selon les principes du **Toyota Production System (TPS)** : **Sécurité, Qualité intégrée (*Jidoka*), zéro gaspillage (*Muda*) et amélioration continue (*Kaizen*)**.

> **Tester en ligne : <https://ndi2026.picokeebs.fr/>**, dans un navigateur ou avec `curl -sL --max-time 10 https://ndi2026.picokeebs.fr/`. Écrans, comptes de démo et parcours : [Tester l'application](#tester-lapplication). Pages de rendu de chaque défi : [Défis relevés](#défis-relevés).

> [!CAUTION]
> **NE PAS TOUCHER : alerte SonarCloud acceptée sur le fichier d'appel Toyota.**
>
> - **`.github/workflows/appeler-tps-challenge.yml` ne se modifie JAMAIS**, même d'un caractère. Le défi Toyota le vérifie par empreinte SHA-256 à chaque run : toute modification **disqualifie l'équipe**.
> - SonarCloud y signale la vulnérabilité **`githubactions:S7637`** (« Use full commit SHA hash for this dependency », ligne 11, `quality.yml@v1`). Elle est **marquée « Accepted » volontairement**. L'organisateur du défi (Fabien Haingue, TMMF) l'a validé : le tag `v1` est imposé pour qu'il puisse mettre à jour ses scripts. Voir [Haingue/nuitdelinfo2026#96](https://github.com/Haingue/nuitdelinfo2026/issues/96).
> - **Interdit** : épingler `quality.yml@v1` par SHA, rouvrir ou modifier cette alerte dans SonarCloud, ou ajouter une exclusion SonarCloud. Les exclusions sont interdites par le règlement.
> - **Toute autre alerte se corrige dans le code.** Ne jamais en passer une en « Accepted » sans l'accord de l'organisateur : il a prévenu que les alertes acceptées **seront vérifiées**.

## Le produit : NamibPulse, l'assistant d'un explorateur seul dans le Namib

Sujet national traité : **« L'assistance numérique d'un explorateur en conditions extrêmes »** (sujet 2018).

NamibPulse accompagne un explorateur seul pendant 121 jours dans le désert du Namib ; la démo s'ouvre au jour 47. Sur son téléphone, sa journée est un chemin de 6 étapes à débloquer dans l'ordre : les étapes de préparation exigent une check-list complète, celles d'effort des constantes revenues dans le vert. Sa montre simulée, la NamibPulse X1, mesure pouls, hydratation, énergie et vigilance chaque seconde, et le QG suit les mêmes données sur l'écran Star Command.

| Axe du sujet national | Ce que fait l'application | Où |
|---|---|---|
| 1. Check-lists, planification et suivi | Journée en 6 étapes : Camp, Sac 4x4, Dune Est, Cagnard, Cap Erg, Hélisurface. Check-list du camp (panneaux solaires, éolienne, périmètre) et du sac (gourdes, rations, connectique, secours), choix de la sortie (Recon 3 h ou Raid 4 j), batterie du matériel connecté. « VALIDER » refuse l'étape et dit ce qui manque. Bilan à l'arrivée : distance, pic de pouls, eau bue. | `/voyage` : `JourneyPathView`, `StepSheet`, `simulation.ts` (`canCompleteStep`) |
| 2. Cockpit numérique portable | Bandeau permanent en haut de l'écran : pouls, eau, énergie, température, état d'alerte ; un appui ouvre la montre. Étape Cap Erg : cap, coordonnées GPS et température (valeurs simulées), boutons qui déclenchent une alerte orage ou vipère, avec la consigne en plein écran puis la confirmation de mise en sécurité. | `/voyage` : `WatchHudBar`, `StepSheet`, `simulation.ts` (`triggerEnvHazard`) |
| 3. Télé-assistance vie | L'eau et l'énergie baissent chaque seconde, plus vite pendant l'effort. Au-delà d'un seuil (pouls > 130, eau < 30 %, énergie < 25 %), une alerte s'affiche ; respiration guidée, boire ou manger ramènent la constante dans le vert. Le bouton « Plus de mouvement » (15 s sans bouger) ouvre « Tout va bien ? » : sans réponse en 15 s, l'écran affiche « SOS transmis au QG » avec la position. Le QG voit, dans un autre onglet du même navigateur, pouls, tracé ECG, constantes, progression, alertes transmises par la montre et journal des événements. | `/montre` : `WatchTwinView` ; `/hq` : `StarCommandLiveView` ; `simulation.ts` (`tickWatchSimulation`) |
| 4. Ergonomie en état de fatigue extrême | Une seule étape affichée à la fois, avec un seul bouton de validation. Boutons d'action d'au moins 52 px de haut, cases de check-list de 58 px, nœuds du chemin de 78 px. La mascotte QrX16 donne la prochaine action en une phrase. « Tout va bien ? » se confirme en glissant le doigt, pas d'un simple appui. Bip et vibration sur alerte, si l'appareil le permet. Palette claire et contrastée prévue pour le plein soleil ; avec `prefers-reduced-motion`, le tracé ECG et le battement du cœur s'arrêtent. Dans l'en-tête de `/acces` et des écrans du cockpit (`/`, `/voyage`, `/montre`, `/hq`), le bouton « Mode fatigue » agrandit l'interface, impose des cibles de 44 px, renforce le texte secondaire et coupe toutes les animations. | `pulse.module.css`, `simulation.ts` (`getPulseMascot`), `SlideToConfirm`, `namib-flow/feedback.ts`, `src/styles/tokens.css`, `src/features/comfort/` |

### Les écrans

- `/` : l'accueil du cockpit, qui s'adapte au compte connecté dans l'onglet (salut, rôle, appel à l'action, ordre des axes du sujet).
- `/voyage` : le chemin de la journée, vu par l'explorateur sur son téléphone.
- `/montre` : le jumeau numérique de la montre NamibPulse X1, avec le bouton « Simuler un dépassement » et un bouton par seuil (« Pouls qui s'emballe », « Gourde vide », « Coup de fatigue », « Plus de mouvement »).
- `/hq` : Star Command, la vue du QG, en lecture seule : constantes de Léa, alertes transmises par la montre, équipe d'expédition.
- `/acces` : le parcours « Jour 1 → Dernier jour » d'un membre d'expédition, de la demande d'accès à la fermeture programmée de son compte.
- `/decathlon` : l'équipement du partenaire Decathlon, une fiche produit qui change de forme selon l'article.
- `/log` : le journal des déploiements, ce que chaque merge sur `main` a mis en ligne, jour par jour : description de la PR, commits apportés avec leur heure, et version actuellement en ligne.
- `curl -sL <site>` : la liaison satellite bas débit, le même cockpit en texte sur 80 colonnes pour un terminal.

`/voyage`, `/montre` et `/hq` partagent le même état.

L'icône de l'onglet (`public/favicon.svg`) dessine une lune, des dunes et le tracé de pouls de la montre X1 sur la crête.

### Parcours de démonstration

1. Ouvrir `/voyage` et `/hq` dans deux onglets du même navigateur.
2. Sur `/voyage`, valider Camp puis Sac 4x4 : « VALIDER » refuse tant qu'une case reste vide.
3. Ouvrir Dune Est : le pouls passe à 142 BPM et l'étape reste bloquée. « RESPIRER / SE CALMER » le ramène sous 100 BPM.
4. Ouvrir la montre (bandeau du haut) et, dans « Simuler un dépassement », appuyer sur « Plus de mouvement ». Glisser pour répondre à « Tout va bien ? », ou laisser le délai de 15 s expirer et voir « SOS TRANSMIS » sur `/hq`.

### Défis relevés

Chaque défi a sa page de rendu dans [docs/defis/](docs/defis/). Tous partagent la même histoire, les mêmes comptes et la même URL publique.

| Défi | Où le voir | Page de rendu |
|---|---|---|
| Sujet national 2018 : l'explorateur en conditions extrêmes | [`/`](https://ndi2026.picokeebs.fr/), `/voyage`, `/montre`, `/hq` | [docs/defis/sujet-national.md](docs/defis/sujet-national.md) |
| Développez façon TPS (Toyota) | Le dépôt lui-même ; [classement](https://haingue.github.io/nuitdelinfo2026/) | [docs/defis/tps-toyota.md](docs/defis/tps-toyota.md) |
| curl-moi ça (Othila Academy) | `curl -sL --max-time 10 https://ndi2026.picokeebs.fr/` | [docs/defis/curl-moi-ca.md](docs/defis/curl-moi-ca.md) |
| Ctrl+Alt+Lab (myDiL) | [`/montre`](https://ndi2026.picokeebs.fr/montre) | [docs/defis/ctrl-alt-lab.md](docs/defis/ctrl-alt-lab.md) |
| Description Produit Caméléon (Decathlon Digital) | [`/decathlon`](https://ndi2026.picokeebs.fr/decathlon) | [docs/defis/decathlon-cameleon.md](docs/defis/decathlon-cameleon.md) (le README détaillé du défi) |
| Jour 1 → Dernier jour (FläktGroup) | [`/acces`](https://ndi2026.picokeebs.fr/acces) | [docs/defis/jour1-dernier-jour.md](docs/defis/jour1-dernier-jour.md) |

- **Toyota** : chaque push sur `main` appelle l'usine qualité du défi (`.github/workflows/appeler-tps-challenge.yml`, jamais modifié) ; `main` est protégée par la CI et le Quality Gate SonarCloud, et les PR sont fusionnées en merge commit.
- **curl-moi ça** : `curl` reçoit le même cockpit en texte sur 80 colonnes, sans HTML. Les écrans `/equipe`, `/qg` et `/aventurier/<n>` lisent les mêmes comptes que `/acces`, et `curl -d … /nouveau` crée un dossier qui apparaît aussitôt sur le site, dans `/acces` et dans le panneau « Liaison satellite bas débit » de `/hq`.
- **Ctrl+Alt+Lab** : la montre NamibPulse X1, au poignet de Léa, recalcule chaque seconde pouls, eau, énergie et température de l'air (bruit à graine, cycle jour/nuit du Namib, aucun `Math.random`) ; au-delà d'un seuil, immobilité comprise, elle alerte et transmet l'alerte à Star Command (`/hq`). Le bouton « Simuler un dépassement » déclenche la réaction d'un appui, et un bouton par seuil rejoue chacun d'eux.
- **Decathlon** : la fiche change de mise en page, de discours et de modules selon l'article (chaussettes, vélo gravel Van Rysel, casque, tente, montre, sac). Les chaussettes et le vélo reprennent les données du JSON fourni par Decathlon.
- **Jour 1 → Dernier jour** : vidéo de démonstration de 1 min 33 s jointe au rendu ; demande en 3 étapes, validation par le QG (accepter, refuser, mettre en pause), suivi en temps réel, récapitulatif, fermeture programmée avec conservation au choix. Comptes de test, sans mot de passe : QG Camille Durand, membre Léa Martin (`lea.martin`).

### Architecture

- **Front** : React 19 et TypeScript, construit par Vite. NamibPulse (`/voyage`, `/montre`, `/hq`) tourne entièrement dans le navigateur : l'état est gardé dans `localStorage` et partagé entre onglets par `BroadcastChannel` (`src/lib/tab-sync.ts`). Il ne passe pas par le serveur.
- **Serveur** : Node 22 sans dépendance npm (`node:http`, TypeScript exécuté directement, dossier `server/`). Il sert le front, l'API `/api/lifecycle/*` et un flux temps réel SSE (`/api/lifecycle/stream`) qui diffuse l'état de `/acces` à chaque changement. Il réutilise la machine à états du front (`src/features/account-lifecycle/engine.ts`). Santé : `/healthz` et `/api/health` (révision en ligne).
- **Données** : SQLite intégré (`node:sqlite`), requêtes préparées et migrations versionnées, dans le volume `/app/data`. Si l'API ne répond pas, `/acces` bascule sur une démo locale dans le navigateur.
- **Livraison** : `Dockerfile.prod` (Node 22 alpine épinglé par digest, utilisateur non-root `node`, `HEALTHCHECK`). Chaque push sur `main` relance `npm run check` et l'audit des dépendances, puis publie l'image sur GHCR (`latest` et `sha-<commit>`). Watchtower sur le VPS, ou une tâche cron sur l'instance de test, la met en ligne : voir [DEPLOY.md](DEPLOY.md).

## Tester l'application

### En ligne

Adresse de production (VPS de l'équipe, en HTTPS) : **<https://ndi2026.picokeebs.fr/>**. `GET /api/health` renvoie la révision de `main` en ligne.

Miroir de secours, à n'utiliser que si la production ne répond pas : <https://pixelpostmortem-hq.tail2479d8.ts.net:10000/> (Tailscale Funnel).

| Écran | Lien | Ce qu'on y fait | Défi |
|---|---|---|---|
| `/` | <https://ndi2026.picokeebs.fr/> | Accueil du cockpit : il s'adapte au compte connecté dans l'onglet et mène aux autres écrans | Sujet national |
| `/voyage` | <https://ndi2026.picokeebs.fr/voyage> | La journée de Léa en 6 étapes : check-lists, paquetage, sorties, constantes. Compte d'expédition actif requis, ou « Explorer en démo avec Léa Martin » | Sujet national |
| `/montre` | <https://ndi2026.picokeebs.fr/montre> | Le jumeau numérique de la montre NamibPulse X1 et « Simuler un dépassement » | Ctrl+Alt+Lab |
| `/hq` | <https://ndi2026.picokeebs.fr/hq> | Star Command, le QG : constantes, alertes de la montre, équipe d'expédition | Sujet national |
| `/acces` | <https://ndi2026.picokeebs.fr/acces> | Connexion, demande d'accès, validation par le QG, cycle de vie du compte | Jour 1 → Dernier jour |
| `/decathlon` | <https://ndi2026.picokeebs.fr/decathlon> | La fiche produit Caméléon, d'un article à l'autre | Description Produit Caméléon |
| `/log` | <https://ndi2026.picokeebs.fr/log> | Ce que chaque merge sur `main` a mis en ligne. Réservé à l'administration du QG (Camille Durand) | Toyota (traçabilité) |
| terminal | `curl -sL --max-time 10 https://ndi2026.picokeebs.fr/` | Le même cockpit en texte sur 80 colonnes ; l'accueil liste les commandes | curl-moi ça |

L'interface, écran par écran :

- **Bandeau commun** : un aplat nuit, sans halo. Le slogan est masqué sur téléphone.
- **Accueil** : un héros sans plaque ni lueur, avec le titre et le registre des comptes de démo. Une carte à part donne la commande du terminal.
- **Voyage** : la journée est un chemin de nœuds plats. L'étape ouverte a un en-tête aligné à gauche et une check-list à filets, et les relevés de la montre restent groupés à toutes les largeurs.
- **Montre** : le cadran est dans un boîtier, entouré de panneaux en fiche technique, avec un seul bouton plein. Sur téléphone, le panneau « Simuler un dépassement » suit le cadran.
- **QG** : Star Command est une salle de contrôle : chiffres de télémétrie, journal dans la colonne des relevés, équipe en tableau à filets, une seule action principale.
- **Accès** : des panneaux à plat. Le tableau de bord du QG tient en un seul relevé, les comptes de démo forment une liste à filets, et les animations durent moins de 300 ms.
- **Decathlon** : la fiche va jusqu'aux bords de l'écran. L'article affiché reste dans l'adresse (`?article=`).
- **Journal** : une frise de déploiements, avec des filtres discrets et des chiffres alignés.

`/voyage`, `/montre` et `/hq` partagent leur état entre les onglets d'un même navigateur : ouvrez-les côte à côte. Le compte choisi sur `/acces` vaut pour tout l'onglet (session propre à l'onglet) : la barre commune affiche qui est connecté.

### Lancer en local

```bash
docker compose up
```

L'application est servie sur <http://localhost:5173> (service `web`, qui attend que l'API soit saine). Les écrans `/`, `/voyage`, `/montre`, `/hq`, `/acces` et `/log` sont décrits dans [Les écrans](#les-écrans). L'image de production est publiée sur GHCR à chaque push sur `main` : voir [DEPLOY.md](DEPLOY.md). La version en ligne est décrite [ci-dessus](#en-ligne).

### Comptes de démo

Aucun mot de passe : on choisit son identité sur l'écran « Connexion » de `/acces`, et elle vaut ensuite pour tout l'onglet. Source : `src/features/account-lifecycle/seed.ts`. Les mêmes comptes sont lus par le terminal (`curl …/equipe`).

| Rôle | Compte | Identifiant | État de départ |
|---|---|---|---|
| QG : administration | Camille Durand | `staff-admin` | Valide, met en pause, refuse ; seule à voir l'horloge de démo |
| Membre actif | Léa Martin | `lea.martin` (dossier `demo-member`) | Compte actif ; l'exploratrice de toute l'histoire, au jour 47 |
| Chef de mission | Sacha Morel | `staff-lead` | Peut programmer ou annuler une fermeture |
| Demande en attente | Noé Petit | `demo-pending` | Envoyée il y a 2 h |
| Demande en pause | Inès Roux | `demo-paused` | Motif : « Balise GPS en rupture : commande lancée » |

### Parcours express « Jour 1 → Dernier jour »

1. **Demande** : sur `/acces`, « Demander un accès », remplir les 3 étapes (« Suivant »), puis « Envoyer la demande ».
2. **Prise en charge et pause** : connecté en Camille Durand, « Prendre en charge », puis « Mettre en pause ». Saisir un motif, puis « Confirmer ».
3. **Validation** : « Reprendre », puis « Valider ». Le récapitulatif d'activation s'affiche.
4. **Fermeture programmée** : « Programmer la fermeture » (au moins 3 jours à l'avance), avec la durée de conservation de son choix.
5. **Horloge de démo** : en Camille Durand, « +3 jours », puis « +1 jour » jusqu'à la date de fermeture.

Pour repartir de zéro : « Réinitialiser la démo », puis « Confirmer la réinitialisation ».

### Où lire la démarche qualité

- [docs/defis/](docs/defis/) : une page de rendu par défi (voir [Défis relevés](#défis-relevés)) ; [docs/defis/tps-toyota.md](docs/defis/tps-toyota.md) pour l'usine logicielle.
- [docs/defis/jour1-dernier-jour.md](docs/defis/jour1-dernier-jour.md) : choix de conception, parcours couvert, preuves de qualité.
- [KAIZEN.md](KAIZEN.md) : le journal d'amélioration continue.
- `/log` : ce que chaque merge sur `main` a mis en ligne. Le journal est généré au build de production ; en local, la page affiche « Journal indisponible pour cette version ».
- Classement Toyota : <https://haingue.github.io/nuitdelinfo2026/>.

## Stack & Chaîne Qualité

- **Environnement unifié** : Docker (`node:22.23.5-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a` en dev pour la parité exacte avec la Quality Factory Toyota, image Node non-root en prod).
- **Frontend** : React 19, TypeScript (`strict` + `noUncheckedIndexedAccess`), Vite 8, CSS Modules + design tokens (`src/styles/tokens.css`).
- **Lint & Poka-Yoke** : Oxlint strict (`--deny-warnings`, plugins `react`, `typescript`, `oxc`, `jsx-a11y`, `unicorn`).
- **Tests & Couverture** : Vitest + Testing Library + `@vitest/coverage-v8` avec génération LCOV (`coverage/lcov.info`) et seuils bloquants (85 % lignes/fonctions/statements, 80 % branches).
- **Sécurité & Déploiement** : audit `npm audit` dans la CI, scan Trivy (`vuln` + `secret` HIGH/CRITICAL) par l'usine qualité du défi Toyota, Dependabot, conteneur Node non-root (front, API et temps réel) avec en-têtes CSP/sécurité, endpoint `/healthz` et données dans un volume.
- **Quality Gate & Heijunka** : Analyse SonarCloud sur PR et sur `main` (via `.github/workflows/appeler-tps-challenge.yml`), avec un rythme de commits régulier toute la nuit.

## Démarrage rapide (équipe & agents IA — 100 % Docker)

```bash
./scripts/tps-init.sh   # Active .githooks, démarre Docker et vérifie l'environnement
gh auth login           # 1 fois par machine : débloque PR + merge auto via ./scripts/tps-ship.sh
```

Vite est alors accessible sur `http://localhost:5173`. Pour livrer une branche courte en mode autonome complet : `./scripts/tps-ship.sh "<type>(<scope>): <titre>"`.

## Backend en développement

```bash
docker compose up -d --build   # démarre `api` (Node, port 8080 interne), puis `web` (Vite) dès que l'API est saine
```

L'application est servie sur `http://localhost:5173` ; Vite relaie `/api` (flux SSE compris) vers le service `api`. Les données SQLite vivent dans `./data/ndi2026.sqlite` (ignoré par git) ; supprimer `./data` remet la démo à zéro.

## Commandes principales (via Docker)

```bash
docker compose exec -T web npm run lint          # Lint strict Oxlint (--deny-warnings)
docker compose exec -T web npm run typecheck     # Vérification TypeScript stricte (tsc -b)
docker compose exec -T web npm test              # Exécute Vitest une fois
docker compose exec -T web npm run test:coverage # Vitest + génère coverage/lcov.info
docker compose exec -T web npm run audit:deps    # Audit sécurité des dépendances (high+)
docker compose exec -T web npm run check         # Chaîne complète : lint + typecheck + test:coverage + build
```

*(Si le conteneur n'est pas démarré : `docker compose run --rm web npm run check`.)*

## Structure du projet

```text
src/
  components/   # Composants UI réutilisables (dont ErrorBoundary) + tests
  features/     # Features autonomes (composant + .module.css + logique + tests)
  lib/          # Logique métier pure et helpers testés unitairement
  styles/       # Design tokens CSS (src/styles/tokens.css)
  test/         # Configuration globale Vitest (setup.ts)
  types/        # Types TypeScript partagés
```

## Workflow de contribution (TPS)

1. Créer une branche courte depuis `origin/main` (`feat/...`, `fix/...`, `test/...`, `refactor/...`).
2. Découper toute tâche large en PR autonomes, une responsabilité par PR.
3. Implémenter la fonctionnalité et ses tests unitaires colocalisés (`*.test.ts(x)`).
4. Vérifier via Docker avec `docker compose exec -T web npm run check`.
5. Pousser la branche et ouvrir une Pull Request vers `main` (merger uniquement quand CI + Quality Gate SonarCloud sont verts).

Voir [AGENTS.md](AGENTS.md) pour le manuel complet, [DESIGN.md](DESIGN.md) pour la charte visuelle, [KAIZEN.md](KAIZEN.md) pour le journal d'amélioration continue et [DEPLOY.md](DEPLOY.md) pour la mise en production.
