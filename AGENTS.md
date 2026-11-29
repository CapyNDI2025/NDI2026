# AGENTS.md — Règles d'équipe & Workflow

Ce document définit les règles absolues pour tous les développeurs et agents IA (Antigravity/Gemini, Claude Code, GitHub Copilot) travaillant sur ce projet.

## 1. Design
- Toujours appliquer le skill `emil-design-eng` (`.agent/skills/emil-design-eng/SKILL.md`) et respecter `DESIGN.md`.
- Utiliser **exclusivement** les CSS Modules (`.module.css`) et les variables CSS de `src/styles/tokens.css`.
- **Zéro couleur hex codée en dur**, **zéro CSS global** (pas de styles globaux ajoutés dans `src/index.css` ou ailleurs).

## 2. Organisation du code & Travail concurrent
- **Collaboration simultanée assumée** : Toute l'équipe et tous les agents travaillent en même temps sur les **mêmes branches** (y compris `main`) et potentiellement sur les **mêmes fichiers ou fonctionnalités**.
- L'agent doit travailler en connaissance de cause : toujours lire l'état le plus récent des fichiers après `git pull` et intégrer les ajouts des autres sans les écraser.
- **Structure des dossiers** :
  - `src/features/<nom-du-defi>/` : chaque feature / mini-app / défi autonome (composant + `.module.css` + logique locale).
  - `src/components/` : composants UI réutilisables (dont `ErrorBoundary`).
  - `src/types/` : types TypeScript partagés.
  - Garder `src/App.tsx` minimal (simple assembleur/routeur). Envelopper chaque feature avec `<ErrorBoundary label="...">` pour éviter qu'un crash runtime bloque toute l'application.
- Éviter de modifier `package.json`, `compose.yaml` ou `src/styles/tokens.css` sans nécessité réelle ; si `package.json` change, prévenir l'équipe (`docker compose up --build`).

## 3. 3D (`three`)
- Utiliser `three` natif dans un élément `<canvas>` via `useRef` et `useEffect`.
- Toujours appeler `renderer.dispose()` au cleanup du `useEffect` et gérer proprement le redimensionnement (`resize`).

## 4. Workflow Git (pull avant chaque feature, check + push dès que ça compile)
1. **Toujours pull avant de commencer** : Avant chaque ajout de feature ou modification, exécuter `git pull --rebase` (ou `git pull`) pour partir de l'état exact du dépôt partagé.
2. **Vérifier lint + types + build** : Après chaque fonctionnalité complète, lancer `npm run check` (`oxlint` + `tsc -b` + `vite build`, ou via `docker compose exec web npm run check`) et vérifier que le comportement fonctionne sans erreur.
3. **Commit & Push immédiat** : Une fois que `npm run check` passe et que ça fonctionne :
   - `git status`
   - `git add <fichiers>`
   - `git commit -m "<type>: <description courte>"`
   - `git pull --rebase` (si de nouveaux commits sont arrivés entre-temps, relancer `npm run check` avant de push)
   - `git push` (ou `git push -u origin HEAD` si nouvelle branche)
4. **Ne jamais faire de `git push --force`**. En cas de conflit lors d'un `git pull --rebase` impossible à résoudre proprement, s'arrêter et demander à l'utilisateur.
