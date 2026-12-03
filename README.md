# NDI 2026 — Usine Logicielle TPS (Toyota Production System)

Socle React + TypeScript + Vite conçu selon les principes du **Toyota Production System (TPS)** : **Sécurité, Qualité intégrée (*Jidoka*), zéro gaspillage (*Muda*) et amélioration continue (*Kaizen*)**.

## Stack & Chaîne Qualité

- **Environnement unifié** : Docker (`node:22.23.5-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a` en dev pour la parité exacte avec la Quality Factory Toyota, image Node non-root en prod).
- **Frontend** : React 19, TypeScript (`strict` + `noUncheckedIndexedAccess`), Vite 8, CSS Modules + design tokens (`src/styles/tokens.css`).
- **Lint & Poka-Yoke** : Oxlint strict (`--deny-warnings`, plugins `react`, `typescript`, `oxc`, `jsx-a11y`, `unicorn`).
- **Tests & Couverture** : Vitest + Testing Library + `@vitest/coverage-v8` avec génération LCOV (`coverage/lcov.info`) et seuils bloquants (85 % lignes/fonctions/statements, 80 % branches).
- **Sécurité & Déploiement** : audit `npm audit` + scan Trivy (`vuln` + `secret` HIGH/CRITICAL), Dependabot, conteneur Node non-root (front, API et temps réel) avec en-têtes CSP/sécurité, endpoint `/healthz` et données dans un volume.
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
2. Découper toute tâche large en mini-PRs autonomes (< 300 lignes hors tests).
3. Implémenter la fonctionnalité et ses tests unitaires colocalisés (`*.test.ts(x)`).
4. Vérifier via Docker avec `docker compose exec -T web npm run check`.
5. Pousser la branche et ouvrir une Pull Request vers `main` (merger uniquement quand CI + Quality Gate SonarCloud sont verts).

Voir [AGENTS.md](AGENTS.md) pour le manuel complet, [DESIGN.md](DESIGN.md) pour la charte visuelle, [KAIZEN.md](KAIZEN.md) pour le journal d'amélioration continue et [DEPLOY.md](DEPLOY.md) pour la mise en production.
