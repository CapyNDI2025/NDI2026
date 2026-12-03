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

---

## Modèle pour les checkpoints de la nuit

```markdown
## Itération #X — <Heure> — <Titre court>
- **Constat (SonarCloud / CI / Vélocité)** : ...
- **Cause racine** : ...
- **Action Kaizen** : ...
- **Impact mesuré** : Couverture X % -> Y %, Smells A -> B, Temps cycle ...
```
