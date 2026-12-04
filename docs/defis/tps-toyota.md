# Défi « Développez façon TPS » (Toyota Motor Manufacturing France) : rendu

## Liens

| Quoi | Lien |
|---|---|
| Dépôt public | https://github.com/CapyNDI2025/NDI2026 |
| Classement du défi (mis à jour toutes les 15 min) | https://haingue.github.io/nuitdelinfo2026/ |
| Énoncé et barème | https://github.com/Haingue/nuitdelinfo2026 |
| Produit livré | https://ndi2026.picokeebs.fr/ (NamibPulse, sujet national 2018) |
| Ce que chaque merge a mis en ligne | https://ndi2026.picokeebs.fr/log (compte admin : se connecter sur `/acces` comme Camille Durand) |

L'évaluation est continue et automatique : chaque push sur `main` déclenche l'usine qualité du défi.

## Le workflow d'appel

`.github/workflows/appeler-tps-challenge.yml` est le fichier imposé par le défi. Il appelle `Haingue/nuitdelinfo2026/.github/workflows/quality.yml@v1` à chaque push sur `main`, avec :

- `team-name: "Capybariste X Carre VIP"` ;
- l'`identity-hash` généré à l'inscription ;
- `sonar-org: "capyndi2025"` ;
- le secret `SONAR_TOKEN`, propre à l'équipe.

**Ce fichier n'est jamais modifié**, parce que le défi le vérifie par empreinte SHA-256. Le crochet `pre-commit` (`.githooks/`) et `scripts/tps-ship.sh` contrôlent qu'aucun commit n'y touche. SonarCloud y signale `githubactions:S7637` (action référencée par le tag `v1` et non par un SHA). L'alerte est passée en « Accepted » avec l'accord écrit de l'organisateur : voir [Haingue/nuitdelinfo2026#96](https://github.com/Haingue/nuitdelinfo2026/issues/96) et l'encadré du [README](../../README.md). Le dépôt n'a **aucune exclusion SonarCloud**, et toute autre alerte se corrige dans le code.

## Les protections de `main`

- Personne ne pousse sur `main` : tout passe par une Pull Request. L'historique le montre : au commit `f58f2bf` (PR #167), la ligne principale de `main` (`git log --first-parent`) comptait 160 commits de fusion, tous venus de PR, et seulement 2 commits directs, ceux de la mise en place initiale du dépôt. Le fichier d'appel Toyota n'a qu'un commit dans l'historique : sa création (`8a11bde`).
- La fusion exige la CI (`check`) et le Quality Gate SonarCloud de la PR (`SonarCloud Quality Gate (PR)`), deux jobs de `.github/workflows/ci.yml`. Cette règle de protection est réglée dans les paramètres GitHub du dépôt, donc absente des fichiers : elle est décrite dans [KAIZEN.md](../../KAIZEN.md) (itération #4, « `main` protégée »).
- Avant une série de fusions, les PR en attente sont fusionnées ensemble en local, et `npm run check` passe sur la combinaison (KAIZEN.md, itération #5, « Jidoka des merges en série »).

## Quality Gate et analyse

| Étape | Où | Ce qui est vérifié |
|---|---|---|
| Sur chaque PR | `ci.yml`, job `check` | `npm ci`, puis `npm run check` (lint Oxlint strict `--deny-warnings`, typecheck `tsc -b`, tests Vitest avec couverture, build), puis `npm run audit:deps` (`npm audit`, niveau high) |
| Sur chaque PR | `ci.yml`, job `SonarCloud Quality Gate (PR)` | Analyse SonarCloud de la PR, avec le rapport LCOV du job `check` |
| Sur chaque push sur `main` | `appeler-tps-challenge.yml` (usine du défi) | Analyse SonarCloud de `main`, scan Trivy des dépendances et des secrets, calcul du score |
| Sur chaque push sur `main` | `deploy.yml` | Nouveau `check` et nouvel audit, image publiée sur GHCR (`latest` et `sha-<commit>`), journal des fusions exporté pour `/log` |

Règles de code tenues pour Sonar (voir [AGENTS.md](../../AGENTS.md)) : aucun `any`, aucun `Math.random` (PRNG à graine), aucun `catch` vide, props `readonly`, aucune duplication (contrôlée avec jscpd par chaque agent avant de livrer), couleurs seulement par jetons CSS.

## La couverture

- Vitest avec le fournisseur v8 : rapports `text`, `lcov` et `html` (`vite.config.ts`). Le fichier `coverage/lcov.info` est transmis à SonarCloud.
- Les seuils bloquants sont configurés dans `vite.config.ts` : 85 % des lignes, des fonctions et des instructions, et 80 % des branches. `npm run check` échoue en dessous, et il est interdit de les baisser.
- Règle d'équipe, plus stricte : 100 % des lignes, branches, fonctions et instructions sur chaque fichier TS/TSX touché par une PR.
- Les tests sont colocalisés (`*.test.ts(x)` à côté du code), côté front (`src/`) comme côté serveur (`server/`).
- Mesure du 4/12 vers 05 h 35, `npm run check` dans Docker sur `main` (`f58f2bf`) plus cette documentation : 0 avertissement Oxlint, 206 fichiers de test et 2 317 tests réussis, couverture globale de 99,52 % des instructions, 98,05 % des branches, 99,84 % des fonctions et 99,58 % des lignes, build réussi.

## Les commits

- Les PR sont fusionnées en **merge commit**, jamais en squash : chaque commit atomique garde son heure d'auteur, et c'est elle que le critère Heijunka mesure.
- Messages en Conventional Commits (`feat(…)`, `fix(…)`, `test(…)`, `docs(…)`, `refactor(…)`…), un commit par pas logique.
- Au 4/12 vers 05 h 30 (`main` = `f58f2bf`) : 427 commits hors fusion et 160 PR fusionnées. Les commits sont répartis sur toute la nuit, de 19 h à 05 h, heure de Paris ; le défi en demande au moins 20.

## Amélioration continue

- [KAIZEN.md](../../KAIZEN.md) : le journal des itérations de la nuit, chacune décrite par un problème, une contre-mesure et une mesure.
- `/log` : une frise de ce que chaque merge sur `main` a mis en ligne, avec la version actuellement déployée (`/api/health` renvoie la révision). L'écran est réservé à l'administration du QG : se connecter d'abord sur `/acces` comme Camille Durand.
- Livraison par tirage : à chaque push sur `main`, la CI publie l'image sur GHCR (`latest` et `sha-<commit>`). Sur le VPS de production, Watchtower vérifie toutes les 60 s s'il y a une nouvelle image et ne met à jour que le conteneur `ndi2026-web`. Il n'y a pas de retour arrière automatique. Quand le VPS est figé sur un tag `sha-<commit>`, il ne suit plus `main` tant qu'on n'a pas changé `IMAGE_NAME` : il peut donc avoir du retard. `GET /api/health` donne la révision en ligne (voir PR #194 et [DEPLOY.md](../../DEPLOY.md)).

## Lien avec le sujet

Le produit qui sort de cette usine est NamibPulse, l'assistance numérique d'un explorateur en conditions extrêmes (sujet national 2018) : voir [sujet-national.md](sujet-national.md).
