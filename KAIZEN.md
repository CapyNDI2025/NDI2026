# KAIZEN.md — Journal d'Amélioration Continue (TPS)

Ce journal trace les itérations d'amélioration continue (*Kaizen*) menées par l'équipe tout au long de la Nuit de l'Info 2026.

## Itération #0 — Initialisation de l'usine logicielle TPS

- **Problème identifié** : Le dépôt initial autorisait les push directs sur `main`, ne contenait ni tests ni rapport de couverture LCOV, incluait du code mort Vite (*Muda*), une configuration TypeScript non stricte et aucun contrôle de sécurité Nginx/CI.
- **Cause racine** : Socle initial orienté prototypage rapide plutôt que chaîne de production qualité.
- **Amélioration appliquée** :
  - Mise en place de Vitest + Testing Library + couverture V8 (`coverage/lcov.info`) avec seuils bloquants et tests initiaux sur `App` et `ErrorBoundary`.
  - Durcissement TypeScript (`strict`, `noUncheckedIndexedAccess`), Oxlint (`--deny-warnings`, règles accessibilité/sécurité/complexité) et hook `.githooks/pre-commit`.
  - Suppression du *Muda* (`src/App.css`, assets Vite inutilisés, dépendance `three` prématurée) et alignement complet sur l'usine officielle Toyota (`node:22-alpine`, LCOV compatible `node_runner.py`, zéro `sonar-project.properties` concurrent).
  - Durcissement CI/CD (`ci.yml` avec Quality Gate SonarCloud sur PR, `deploy.yml`), Dependabot, template de PR, `nginx.conf` (CSP + headers sécurité + `/healthz`) et `Dockerfile.prod` non-root.
  - Refonte de `AGENTS.md` en manuel TPS pour synchroniser tous les agents IA.

## Itération #1 — Jidoka : retour au vert du Quality Gate SonarCloud

- **Constat (SonarCloud)** : Premier scan `main` en échec sur le Quality Gate (couverture New Code 20 % par `src/main.tsx` non couvert + note Sécurité C due à `npm ci` sans `--ignore-scripts`, permissions `--chown` dans `Dockerfile.prod` et actions GitHub non épinglées par SHA complet).
- **Cause racine** : `src/main.tsx` était exclu de la couverture locale `vite.config.ts` alors que l'usine Toyota scanne tout le dépôt, et les workflows/Dockerfiles n'appliquaient pas encore le durcissement supply-chain maximal (`--ignore-scripts` + commit SHA).
- **Action Kaizen** :
  - Ajout de `src/main.test.tsx` (cas nominal `#root` présent + cas d'erreur `#root` absent) et suppression de l'exclusion `src/main.tsx` dans `vite.config.ts`.
  - Ajout de `--ignore-scripts` à tous les `npm ci`, passage des fichiers copiés dans `Dockerfile.prod` en lecture seule pour `USER 101`, et épinglage par SHA 40 caractères des actions GitHub tierces dans `ci.yml` et `deploy.yml`.
- **Impact mesuré** : Couverture `src/` 80,0 % → 100,0 %, vulnérabilités CI/Docker corrigées vers Security Rating A.

## Itération #2 — 3 déc. 21 h — Jidoka : faux positif du hook dans les worktrees parallèles

- **Constat (vélocité)** : pendant la mise en production parallèle du défi « Jour 1 → Dernier jour » (10 mini-PR simultanées, une par worktree Git), 7 commits sur 10 ont été bloqués par `.githooks/pre-commit` (`oxlint: not found`), alors que `npm run check` passait dans Docker.
- **Cause racine (5 pourquoi)** : la vérification Docker montait le worktree avec un volume anonyme `-v /app/node_modules` → Docker crée un dossier `node_modules` **vide** côté hôte → le hook testait seulement `[ -d node_modules ]` → il lançait `npm run lint` sur l'hôte, sans binaires.
- **Action Kaizen** :
  - Hook : la branche « dépendances locales » exige désormais les binaires réels (`node_modules/.bin/oxlint` et `tsc`), sinon elle retombe sur le rappel Docker.
  - Vérification des worktrees sans artefact : `docker run --rm -v "$PWD:/src:ro" ndi2026-web sh -c 'cp -r /src/. /app/ && npm run check'` (le worktree est copié dans l'image, qui garde ses propres `node_modules`).
  - Revue croisée systématique avant merge (2 relecteurs indépendants) : 1 bug de date dans le suivi, 3 pertes de focus clavier et 1 état de formulaire conservé entre deux comptes corrigés **avant** d'atteindre `main`.
- **Impact mesuré** : 0 contournement de hook (`--no-verify` refusé et jamais utilisé), 0 run rouge sur `main`, 25 PR fusionnées en `--merge`, couverture `main` 100 % lignes / 97 % branches sur 371 tests.

## Itération #3 — 3 déc. — Jidoka : zéro duplication et cadence de merge
- **Constat (SonarCloud / CI / Vélocité)** : SonarCloud mesurait 14,2 % de duplication sur une PR (la persistance SQLite), avec 93,9 % de couverture. Plusieurs PR étaient fusionnées sous 100 % de branches (97,4 % sur `main`). Il restait 4 petits clones dans les tests (démarrage de serveur HTTP recopié, séquence « motif + Confirmer »). 17 PR ont été fusionnées en rafale en 9 minutes (21 h 10 à 21 h 19), ce qui a fait annuler des analyses CI.
- **Cause racine** : aucune mesure de duplication ni de couverture **par fichier** avant la PR ; vérifications locales tuées par manque de mémoire (Docker 5,8 Go, 20 agents en parallèle) ; pas de cadence de merge.
- **Action Kaizen** :
  - Règle « 100 % sur les 4 métriques par fichier touché + 0 clone » ; contrôle jscpd (50 tokens) sur chaque branche avant la PR.
  - Contrôle SonarCloud par PR (`new_coverage`, `new_duplicated_lines_density`, Quality Gate) avant merge.
  - Vérification locale ciblée sur un seul worker, la suite complète étant faite par la CI.
  - Helpers de test partagés (`server/testing/http-server.ts`, `src/test/lifecycle-actions.ts`).
  - Expression régulière super-linéaire (Sonar S8786) remplacée par un helper linéaire partagé `pathOf`.
  - Merges cadencés à 3 par heure maximum (skill `tps-pr-ship`).
- **Impact mesuré** : duplication de la PR 14,2 % → 0 % ; clones jscpd sur le dépôt 4 → 0 ; couverture des PR suivantes 100 % ; `main` : Quality Gate OK, 0 issue, 0 % de duplication.

## Itération #4 — 3 déc. nuit — Jidoka : fiabilité du parcours « Jour 1 → Dernier jour » et de l'usine

Mesures tirées de `git log origin/main --first-parent` (44 PR fusionnées entre #57 et #98) et des descriptions de PR citées.

### Qualité : revue et tests qui trouvent ce que la CI ne voit pas
- **Erreurs silencieuses** — *Problème* : des échecs étaient avalés (`() => undefined`, repli sans log, 404 à la place d'un `EACCES`). *Contre-mesure* : revue et audit `silent-failure-hunter` de la couche serveur (#83) et client (#84) ; chaque échec est journalisé (`[lifecycle]`), sans jamais écrire l'état (adresses e-mail) dans les logs. *Mesure* : 2 PR de correction, 148 et 132 lignes hors tests, 100 % des 4 métriques sur les fichiers touchés ; 563 tests verts sur #84.
- **Identifiants uniques** — *Problème* : deux membres de même nom recevaient le même identifiant `prenom.nom`. *Contre-mesure* : le test d'intégration HTTP de #79 (299 lignes de tests, 0 ligne applicative) l'a révélé ; correctif #81 (`uniqueLogin` : `base`, `base2`…, comptes fermés compris). *Mesure* : correctif de 25 lignes hors tests ; le test d'intégration a été validé par 4 mutations, les 4 font échouer la suite.

### Fiabilité : refuser de casser plutôt que de perdre
- **Base corrompue (Jidoka)** — *Problème* : une base illisible était remplacée par la démo, sans log, tous les comptes perdus. *Contre-mesure* : `load()` distingue base vide (seed) et contenu invalide ; `CorruptStateError` nomme la table et la ligne, le serveur refuse de démarrer et la base reste intacte (#83). Le tick des rappels journalise un échec de sauvegarde et réessaie ; `SIGTERM`/`SIGINT` ferment proprement. *Mesure* : arrêt vérifié dans le conteneur, sortie 0, aucun WAL résiduel ; `vitest run server` stable sur 3 exécutions.
- **Client synchronisé sans SSE** — *Problème* : sans flux SSE, une action réussissait mais l'écran restait figé. *Contre-mesure* : l'instantané renvoyé par chaque mutation est validé et publié ; les instantanés plus anciens sont ignorés ; reconnexion avec backoff borné 2 → 4 → 8 → 16 → 30 s (#84). *Mesure* : 563 tests verts, 100 % sur `client.ts`, `store.ts`, `useLifecycle.ts`.
- **Repli de stockage** — *Problème* : avec le stockage bloqué ou sans `BroadcastChannel`, `/acces` affichait une erreur au lieu de la démo. *Contre-mesure* : sonde de lecture/écriture/suppression, puis store en mémoire (#82) ; un état illisible est copié sous `….corrupt` avant le repli (#84). *Mesure* : 5 cas paramétrés, 100 % sur `create-client.ts`, 552 tests verts.

### Livraison : image prouvée, déploiement tiré, `main` protégée
- **Garde-fou de l'image de prod** — *Problème* : l'image copiait une liste de 12 fichiers et omettait `api-errors.ts` : crash au démarrage (`ERR_MODULE_NOT_FOUND`). *Contre-mesure* : copie du dossier entier (#76) et `image-contract.test.ts` (#79), qui suit les imports de `server/` et échoue hors de ce que l'image contient. *Mesure* : le test aurait détecté ce crash ; 1 image Node unique remplace nginx (#76, #98).
- **Images épinglées et tag `sha-`** — *Problème* : base Node et actions flottantes, `latest` seul. *Contre-mesure* : `node:22.23.5-alpine` épinglée par digest dans les deux étapes, `checkout` et `setup-node` épinglées par SHA, tag immuable `sha-<commit>` publié seulement si la CI passe (#85). *Mesure* : `docker build -f Dockerfile.prod` OK, `v22.23.5` dans l'image ; diff d'environ 30 lignes.
- **Déploiement continu par tirage** — *Problème* : déployer vers l'instance de test sans clé SSH ni accès entrant dans un dépôt public. *Contre-mesure* : l'instance de test tire le tag `sha-` (#85, `DEPLOY.md`), `latest` reste pour Watchtower en prod. *Mesure* : 0 secret ajouté, 0 runner auto-hébergé.
- **Cadence de merge** — *Problème* : « 1 PR / 15 min » limitait le débit ; après lecture du barème, la règle devient « fusion dès que la PR est verte ». Les 11 PR en attente sont d'abord vérifiées **combinées** avant d'être fusionnées. *Mesure* : 11 fusions entre 23 h 47 et 23 h 55 (#79 à #57), pour 44 PR fusionnées sur la nuit; l'itération #3 avait relevé 17 fusions en rafale en 9 minutes, qui annulaient des analyses CI.
- **`main` protégée** — *Problème* : sans checks obligatoires, une PR rouge pouvait être fusionnée. *Contre-mesure* : `main` exige la CI et le Quality Gate SonarCloud. *Mesure* : sur `main`, 91 fusions de PR et 2 commits directs, tous deux le setup initial du dépôt.

## Itération #5 — 4 déc. nuit — Jidoka : recette réelle, tests sous charge, traçabilité

Mesures tirées de `git log origin/main` et des descriptions de PR citées (#85 à #120).

### Qualité : la recette et le test de bout en bout trouvent ce que les tests unitaires ne voient pas
- **Recette en navigateur réel** — *Problème* : le défi « Jour 1 → Dernier jour » n'était validé que par des tests, jamais sur l'image de prod. *Contre-mesure* : recette dans un navigateur sur l'image de prod ; chaque défaut relevé a été corrigé : homonymes indistinguables et panneau de fermeture inaccessible (#110), remise à zéro de la démo avant la vidéo (#113), « en attente » explicite et pause distincte du refus par le texte et non la seule couleur (#115). *Mesure* : toutes les exigences du défi validées ; #110 à 603 tests, #113 à 855 tests, 100 % des 4 métriques sur les fichiers touchés.
- **Bug trouvé par le test de bout en bout** — *Problème* : en mode local, les échéances (rappel, fermeture) n'étaient traitées qu'après une action : une page rouverte après la date affichait encore « Fermeture programmée ». *Contre-mesure* : le test de parcours de #108 (vraie page `/acces`, sans mock, deux onglets) l'a révélé ; `load()` traite désormais les échéances dues. *Mesure* : 8 lignes de correctif hors tests, test rouge avant / vert après, 935 tests verts, `client-local.ts` à 100 %, canal distinct par onglet validé par mutation.
- **Tests stabilisés sous charge** — *Problème* : des tests du parcours dépassaient 5 s quand toute la suite tourne en parallèle (risque de CI rouge sur `main`). *Contre-mesure* : cause mesurée avec Docker `--cpus=0.25 --maxWorkers=1` : un `getByRole` sur la page entière coûte environ 0,4 s, la frappe n'est pas en cause ; `userEvent.setup({ delay: null })`, helper `pasteInto`, requêtes restreintes par `within` (#120). Un vrai échec intermittent a aussi été trouvé : `findByRole('heading', { name: 'Connexion' })` dépassait 1000 ms (2 échecs sur 4 avant, 0 sur 8 après). *Mesure* : RequestForm 5,3 s (échec) → 2,4 s ; AccountLifecycle 4,6 → 2,7 s ; journey 9,3 → 4,0-5,0 s ; suite `account-lifecycle` 10/10 verte ; aucun seuil global modifié.

### Fiabilité : ne jamais fusionner une combinaison rouge
- **Jidoka des merges en série** — *Problème* : des PR vertes isolément peuvent être rouges ensemble. *Contre-mesure* : avant chaque série de fusions, les PR en attente sont fusionnées localement et `npm run check` est lancé sur leur combinaison. *Mesure* : la branche des libellés de statut (#115) cassait des tests de parcours ajoutés par #108 ; les tests ont été alignés (`3f05b79`) avant fusion, et la combinaison avec `main`, #113 et #114 passait à 1021 tests verts. Aucun `main` rouge sur la série.

### Livraison et traçabilité : savoir ce qui tourne et ce que chaque déploiement a apporté
- **Révision exposée et déploiement par tirage** — *Problème* : impossible de savoir quel commit tourne sur une instance, et déployer vers l'instance de test sans clé SSH ni runner. *Contre-mesure* : `/api/health` renvoie la révision en cours d'exécution (`0563b12`) et l'instance de test tire le tag immuable `sha-<commit>` (#85). *Mesure* : diff d'environ 30 lignes hors code applicatif, 0 secret ajouté, `v22.23.5` vérifié dans l'image.
- **Journal des déploiements `/log`** — *Problème* : aucune trace lisible de ce que chaque déploiement apporte. *Contre-mesure* : page `/log` alimentée par l'historique des merges, extrait par la CI juste avant le build, groupée par jour, avec badge « En ligne » sur la révision de `/api/health` (#118). *Mesure* : 6 commits atomiques, 291 lignes hors tests, 100 % sur `changelog.ts`, `ChangelogPage.tsx` et `App.tsx`, 1077 tests verts ; vérifié dans l'image de prod (`/log` 200, `/changelog.json` sous la CSP).

### Gouvernance : lire le barème, protéger l'acquis
- **Barème Toyota lu dans le code** — *Problème* : la règle « 1 merge toutes les 15 minutes » reposait sur une hypothèse. *Contre-mesure* : lecture de `scoring.py` : le Heijunka compte l'heure d'écriture des commits, pas celle des merges ; le cadencement des merges est abandonné au profit de commits atomiques réguliers, un par thème, poussés au fil de l'eau. *Mesure* : règle déjà posée dans `AGENTS.md` (≥ 20 commits, distribution horaire régulière, toujours `--merge`).
- **Garde-fou SonarCloud** — *Problème* : l'alerte `githubactions:S7637` du fichier d'appel est acceptée avec l'accord de l'organisateur, qui vérifiera les alertes acceptées ; un agent ou un humain « zélé » pourrait la corriger et disqualifier l'équipe. *Contre-mesure* : encadré « NE PAS TOUCHER » dans le README et règle Poka-Yoke précisée dans `AGENTS.md` (#109). *Mesure* : 10 lignes de documentation, 0 fichier de workflow modifié.

## Itération #6 — 4 déc. — Version curl, moteur 3D ASCII et jeu des aventuriers

Mesures tirées de la branche `feat/terminal-jeu` (environ 50 commits), intégrée à `origin/main`.

- **Constat (Vélocité / Qualité)** : le site n'était jouable qu'au navigateur. La version terminal (`curl -sL <site>`) devait servir les mêmes dossiers que `/acces`, avec un moteur 3D ASCII sans dépendance et un jeu de survie par aventurier, sans dégrader le Quality Gate. Une revue manuelle selon les règles SonarCloud a relevé **69 problèmes** (complexité cognitive, fonctions longues, duplication, replis inatteignables, exports morts) avant toute PR.
- **Cause racine** : `server/terminal` et `server/game` ont grandi sur une branche longue, hors de la boucle SonarCloud des PR. Les replis défensifs « au cas où » créaient des branches impossibles à couvrir. Les règles du jeu n'étaient vérifiées que partie par partie, jamais sur une mission complète.
- **Action Kaizen** :
  - Version curl servie sur les mêmes chemins que le site (`/`, `/equipe`, `/qg`, `/aventurier/<n>`, `/aventurier/<n>/journee`, `/nouveau`) : texte brut de 80 colonnes au plus, et les POST du terminal restent soumis à la limite de débit des mutations (429 en texte hors `/api`).
  - Moteur 3D en fonctions pures (`server/terminal/3d` : mathématiques, maillages, rastériseur ASCII ombré, scènes), sans `three` ni dépendance npm.
  - Jeu déterministe par graine (`server/game` : matinée en six étapes, sorties avec incidents, nuits, fin de mission, score, interventions du QG), une petite partie SQLite par aventurier, nettoyée au tick quand le compte est fermé.
  - **61 des 69 problèmes corrigés** dans le code (aucune alerte acceptée) : parcours linéaires, helpers partagés, suppression des replis inatteignables et des exports inutilisés.
  - Tests des règles sur des missions jouées automatiquement de bout en bout, et des routes par HTTP réel.
- **Impact mesuré** : **100 % des 4 métriques** (lignes, fonctions, instructions, branches) sur chaque fichier de `server/terminal` et `server/game`. 38 fichiers de tests et 310 cas pour ce périmètre. Bugs trouvés par les tests avant livraison : jours vécus comptés au-delà de la fin de mission (`181075c`), système de camp inconnu refusé en 409 au lieu d'une erreur de formulaire 400 avec l'exemple de commande (`0f61636`), noms à double largeur (emoji) qui cassaient l'alignement (`1bfa550`), vérification du sac qui pointait la mauvaise batterie (`cbfb05e`), et à l'intégration à `main` les nouveaux états de la frise et le libellé « En attente de prise en charge », qui débordait des colonnes du registre. 0 dépendance ajoutée, `audit:deps` vert, image de prod vérifiée par `image-contract.test.ts` et `docker build -f Dockerfile.prod`.

---

## Modèle pour les checkpoints de la nuit

```markdown
## Itération #X — <Heure> — <Titre court>
- **Constat (SonarCloud / CI / Vélocité)** : ...
- **Cause racine** : ...
- **Action Kaizen** : ...
- **Impact mesuré** : Couverture X % -> Y %, Smells A -> B, Temps cycle ...
```
