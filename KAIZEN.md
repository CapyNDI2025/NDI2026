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

---

## Modèle pour les checkpoints de la nuit

```markdown
## Itération #X — <Heure> — <Titre court>
- **Constat (SonarCloud / CI / Vélocité)** : ...
- **Cause racine** : ...
- **Action Kaizen** : ...
- **Impact mesuré** : Couverture X % -> Y %, Smells A -> B, Temps cycle ...
```
