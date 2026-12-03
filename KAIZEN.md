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

---

## Modèle pour les checkpoints de la nuit

```markdown
## Itération #X — <Heure> — <Titre court>
- **Constat (SonarCloud / CI / Vélocité)** : ...
- **Cause racine** : ...
- **Action Kaizen** : ...
- **Impact mesuré** : Couverture X % -> Y %, Smells A -> B, Temps cycle ...
```
