# AGENTS.md — Manuel d'Usine Logicielle TPS (NDI 2026)

Ce document définit les règles absolues pour **tous** les développeurs et agents IA (Antigravity/Gemini, Claude Code, GitHub Copilot) travaillant sur ce dépôt.

---

## 0. Gouvernance Défi Toyota TPS & Score Maximum (`Haingue/nuitdelinfo2026`)

Ce projet concourt au défi **Toyota Motor Manufacturing France — « Développez façon TPS »**. **À CHAQUE prompt** (même court, flou ou pressé), l'agent IA doit viser le **score maximum (100/100 + +8 bonus)** et livrer le code le plus propre possible :

- **Qualité à la livraison (60 pts)** : Quality Gate SonarCloud **vert** (`20`), Maintenabilité **A** (`15`), Sécurité **A** (`10`), Couverture **≥ 60 %** (règle équipe : **100 %** sur chaque fichier touché, `10`), Supply Chain Trivy **0 vulnérabilité HIGH/CRITICAL & 0 secret** (`5`).
- **Kaizen — trajectoire (40 pts)** : Pente de progression (`20`), Résilience Jidoka (`10`), **Heijunka** (`10` — entropie de l'heure UTC d'**auteur** des commits de `main`, **≥ 20 commits** → fusion **toujours en merge commit** (`--merge`), jamais `--squash` ni rebase, pour que chaque commit atomique arrive sur `main` avec son heure réelle d'écriture).
- **Bonus / Malus** : `+5` si aucun run rouge sur `main` (`0` régression), `+3` si correction immédiate, `-5` régression finale, `-10` Quality Gate rouge à la livraison, `-50` hors sujet.

### Mode autonome systématique obligatoire
1. **Skill PR & Merge** : appliquer systématiquement `.agent/skills/tps-pr-ship/SKILL.md` (partagé avec Gemini/Antigravity, Claude Code et Copilot) pour toute création, vérification, correction *Andon* et fusion de PR.
2. **Bootstrap** : si `core.hooksPath` ≠ `.githooks` ou si Docker `web` est arrêté, exécuter d'abord `./scripts/tps-init.sh`.
3. **Excellence systématique** : code modulaire, logique pure séparée de l'UI, typage strict (`readonly`, zéro `any`), accessibilité, design tokenisé, zéro duplication (0 clone jscpd) et tests colocalisés à 100 %.
4. **Livraison 1-commande** : pour **chaque** lot, committer en Conventional Commits puis exécuter **`./scripts/tps-ship.sh "<type>(<scope>): <titre>" "<résumé>"`** (Poka-Yoke + Docker `check` + `audit:deps` + push + PR + `gh pr checks --watch` + `gh pr merge --merge --delete-branch` + resync `main`). Sans `gh` (absent de certaines machines), ouvrir et fusionner la PR depuis l'interface web de GitHub, avec les mêmes contrôles (§3, point 5).

---

## 1. Philosophie TPS & Règle de la corde *Andon* (Jidoka)

- **La qualité prime sur la quantité de fonctionnalités** : ce qui sort de la ligne doit être testé, propre, sûr et sans dette technique.
- **Corde *Andon* (arrêt de ligne)** : si le Quality Gate SonarCloud, la CI ou `npm run check` passe au rouge, **toute nouvelle feature s'arrête immédiatement**. La priorité absolue devient le retour au vert.
- **Zéro contournement** (*Poka-Yoke*) : il est strictement interdit de :
  - baisser les seuils de couverture dans `vite.config.ts`,
  - modifier ou supprimer le workflow officiel `.github/workflows/appeler-tps-challenge.yml` (vérifié par SHA-256 à chaque exécution), **y compris pour « corriger » l'alerte SonarCloud `githubactions:S7637` qu'il déclenche** : cette alerte est volontairement marquée « Accepted » avec l'accord de l'organisateur (voir l'encadré « NE PAS TOUCHER » du README), et elle ne doit être ni rouverte ni corrigée,
  - passer une autre alerte SonarCloud en « Accepted » ou « False positive », ou ajouter une exclusion SonarCloud : toute alerte se corrige dans le code (l'organisateur vérifie les alertes acceptées),
  - désactiver des règles avec `// oxlint-disable`, `@ts-ignore`, `@ts-expect-error`, ou contourner le typage avec `any`.

---

## 2. Exécution 100 % Docker obligatoire

- **Interdiction d'exécuter `npm` ou `node` directement sur la machine hôte** : toute la chaîne s'exécute dans Docker pour garantir le même environnement `node:22-alpine` (parité avec l'usine Toyota) pour toute l'équipe.
- Toujours utiliser `-T` avec `docker compose exec` (mode non-interactif obligatoire pour les agents IA) :
  - Si le service `web` tourne déjà :
    - `docker compose exec -T web npm run check`
    - `docker compose exec -T web npm run lint`
    - `docker compose exec -T web npm run typecheck`
    - `docker compose exec -T web npm run test:coverage`
    - `docker compose exec -T web npm run audit:deps`
  - Si le service `web` ne tourne pas encore : démarrer `docker compose up -d` puis utiliser `docker compose exec -T web ...` (ou `docker compose run --rm web npm run check`).
  - Depuis un worktree git, sans rien écrire sur l'hôte (image `ndi2026-web` construite par `docker compose` dans le dossier principal) : `docker run --rm -v "$PWD:/src:ro" ndi2026-web sh -c 'cp -r /src/. /app/ && npm run check'`.
- En cas d'ajout exceptionnel et validé d'une dépendance npm :
  1. Synchroniser `package-lock.json` via Docker : `docker run --rm -v "$PWD:/app" -w /app node:22-alpine npm install`
  2. Reconstruire et redémarrer le conteneur : `docker compose up -d --build -V`
  3. Vérifier `docker compose exec -T web npm run audit:deps` (et garder 0 vulnérabilité HIGH/CRITICAL pour Trivy).

---

## 3. Protocole « Sale Prompt → Découpage automatique en Mini-PRs »

Les membres de l'équipe envoient volontairement des prompts larges, rapides ou informels. **C'est à l'agent IA seul — jamais à l'utilisateur — de découper le travail en micro-PRs TPS conformes.**

### Règle de découpage AVANT de coder
Si une demande couvre plusieurs responsabilités indépendantes, l'agent la découpe en lots atomiques séquentiels et livre **1 branche courte + 1 PR par lot** (aucune limite de taille imposée : on découpe par responsabilité, pas par nombre de lignes) :
1. **Lot 1 — Logique pure & tests** (`feat(<scope>): add pure logic and unit tests`) : types + fonctions pures (`src/lib/` ou `src/features/<nom>/logic.ts`) + tests unitaires à 100 %.
2. **Lot 2 — Interface & tests** (`feat(<scope>): add UI component and tests`) : composant React + `.module.css` (tokens uniquement) + tests Testing Library.
3. **Lot 3 — Intégration minimale** (`feat(<scope>): integrate feature into App`) : branchement minimal dans `src/App.tsx` (enveloppé dans `<ErrorBoundary label="...">`) + test.

*(Si la demande n'a qu'une seule responsabilité claire, une seule PR suffit.)*

### Contraintes strictes par mini-PR
1. **Interdiction absolue de commit ou push direct sur `main`.**
2. **Toujours partir de `origin/main` à jour** :
   - `git fetch origin && git checkout -b <type>/<sujet-court> origin/main` (`feat/`, `fix/`, `test/`, `refactor/`, `docs/`, `chore/`).
3. **Validation Docker + Poka-Yoke obligatoire avant d'ouvrir la PR** :
   - Exécuter `./scripts/tps-ship.sh "<type>(<scope>): <titre>" "<résumé>"` (qui valide `.github/workflows/appeler-tps-challenge.yml`, les anti-patterns `src/`, `docker compose exec -T web npm run check` et `audit:deps`).
4. **Commits atomiques Conventional Commits** :
   - `feat(scope): ...`, `fix(scope): ...`, `test(scope): ...`, `refactor(scope): ...`, `docs(kaizen): ...`.
   - Un vrai pas logique par commit (test + code, style, doc), poussé aussitôt (`git push -u origin HEAD`), sans gonfler le code ni découper artificiellement.
5. **Cycle PR + Merge automatique complet** :
   - `./scripts/tps-ship.sh` pousse (`git push -u origin HEAD`), crée la PR via `gh pr create --base main`, suit `gh pr checks --watch`, puis merge via **`gh pr merge --merge --delete-branch`** (jamais `--squash` ni `--rebase` : les commits atomiques gardent leur heure d'écriture sur `main`) et resynchronise `main`.
   - Sans `gh` (ou non authentifié), le script pousse la branche et affiche le lien `https://github.com/CapyNDI2025/NDI2026/compare/main...<branche>?expand=1`. Ouvrir la PR depuis ce lien, attendre que `check` et `SonarCloud Quality Gate (PR)` soient verts, puis fusionner avec **« Create a merge commit »** (jamais « Squash and merge » ni « Rebase and merge ») et supprimer la branche.
6. **Éviter les chaînes de branches empilées** : privilégier des lots autonomes ou attendre le merge sur `main` avant de brancher le lot suivant (pendant l'attente, enchaîner sur une autre mini-PR indépendante).
7. **Rythme Kaizen & Heijunka régulier** : le Heijunka mesure l'heure d'écriture des commits de `main`, pas celle des merges. Committer et pousser régulièrement toute la nuit (≥ 20 commits au total), éviter les fusions en rafale (elles annulent des analyses CI) et **ne jamais modifier** `.github/workflows/appeler-tps-challenge.yml`.
8. **Gel de `main` en fin de nuit** : arrêter les fusions avant la livraison, `main` et la Quality Gate au vert. Le barème retire 5 points si le dernier lot est en régression et 10 si la gate est rouge ; une nouvelle heure de commits avec peu de commits fait aussi baisser le Heijunka.

### Checklist pré-push non négociable (même si le prompt utilisateur est pressé ou informel)
- [ ] Bootstrap vérifié (`./scripts/tps-init.sh`), branche courte dédiée (jamais `main`).
- [ ] Chaque fichier `src/` ajouté/modifié a son test colocalisé (100 % des 4 métriques), 0 clone jscpd, et `./scripts/tps-ship.sh` passe à 100 % (Docker `check` + `audit:deps`).
- [ ] Aucun `Math.random()`, `any`, `TODO`, `console.log`, clé réaliste/faux secret Trivy, prop non `readonly` ou couleur hex en dur.
- [ ] La PR est ouverte, vérifiée par CI + SonarCloud et fusionnée en merge commit (`--merge --delete-branch`, ou « Create a merge commit » dans l'interface web si `gh` est absent), sans toucher `.github/workflows/appeler-tps-challenge.yml`.

---

## 4. Definition of Done — Tests & Couverture (LCOV / Vitest)

- **Zéro code non testé** : chaque module logique (`src/**/*.ts`) et chaque composant React (`src/**/*.tsx`) doit être livré avec son fichier `*.test.ts(x)` colocalisé.
- **Règle équipe : 100 %** des 4 métriques (lignes, branches, fonctions, instructions) sur chaque fichier `.ts`/`.tsx` ajouté ou modifié. Le seuil global bloquant de `vite.config.ts` (**85 %** lignes/fonctions/statements, **80 %** branches) n'est qu'un filet : il ne suffit pas et ne se baisse jamais.
- **Tester utile** : couvrir les cas nominaux, les cas limites (`null`, `undefined`, tableaux vides, bornes) et les chemins d'erreur.
- **Séparation logique / rendu** : extraire toute logique métier, calcul, formatage ou machine à états dans des fonctions pures sous `src/lib/` ou `src/features/<nom>/logic.ts` (faciles à tester à 100 %). Garder les composants React fins.

---

## 5. Règles "Anti-SonarCloud" (*Poka-Yoke* pour agents IA)

Tout agent doit prévenir à la source les Bugs, Vulnerabilities, Security Hotspots et Code Smells SonarCloud :

- **Complexité cognitive maîtrisée** :
  - Fonctions courtes (≤ 40 lignes), profondeur d'imbrication ≤ 3 (`max-depth`), complexité cyclomatique ≤ 12 (`complexity`).
  - Privilégier les *early returns* et le découpage en helpers nommés.
- **Zéro duplication (< 3 % au sens SonarCloud, 0 clone jscpd à 50 tokens minimum, tests compris)** :
  - Factoriser immédiatement tout bloc ou logique répété dans `src/components/` ou `src/lib/`.
- **Sécurité (zéro Security Hotspot / Vulnérabilité)** :
  - **Jamais de `Math.random()`** (flaggé en Security Hotspot par SonarCloud) → utiliser `crypto.randomUUID()`, `crypto.getRandomValues()` ou un compteur déterministe.
  - **Jamais de `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`**, ni de regex ambiguës exposées au ReDoS.
  - Toujours ajouter `rel="noopener noreferrer"` sur les liens `target="_blank"`.
  - **Zéro secret, token, clé API ou mot de passe en dur** dans le code **ou les tests** (le scanner **Trivy** analyse aussi les tests : ne jamais écrire de fausse clé API ou JWT réaliste dans une fixture, utiliser des chaînes neutres comme `'sample-value'`).
  - **Dockerfiles** : toujours conserver un `USER` non-root et des `COPY` explicites (jamais de `COPY . .` ni de suppression de `USER`).
- **Hygiène, Typage SonarCloud & Accessibilité** :
  - Toujours marquer les props React et états immuables en `readonly` (`readonly prop: Type` ou `Readonly<Props>`, règle `typescript:S6759`), ainsi que les propriétés de classe non réassignées (`private readonly`, règle `typescript:S2933`).
  - Appliquer les **mêmes exigences qualité et anti-duplication** aux fichiers `*.test.ts(x)` (SonarCloud les analyse aussi hors couverture).
  - Zéro `any`, zéro assertion non-null `!` hors tests, zéro bloc `catch` vide.
  - Zéro `TODO`, `FIXME`, `HACK` et zéro code commenté laissé dans le dépôt (chaque `TODO` crée un Code Smell SonarCloud).
  - Zéro `console.log` dans `src/` (seuls `console.warn` / `console.error` justifiés sont tolérés).
  - Jamais d'index de tableau comme `key` React (`key={index}`).
  - HTML sémantique et accessible (`<button type="button">` au lieu de `<div onClick>`, `aria-label` sur boutons icônes, `<label>` associé aux champs).
- **Zéro *Muda* (gaspillage)** :
  - Aucun fichier, export, type, style, variable ou asset inutilisé.
  - Ne pas ajouter de dépendance npm sans besoin avéré et sans vérifier `docker compose exec -T web npm run audit:deps`.

---

## 6. Design, Organisation du code & Travail concurrent

- **Design** :
  - Toujours appliquer le skill `emil-design-eng` (`.agent/skills/emil-design-eng/SKILL.md`) et respecter `DESIGN.md`.
  - Utiliser **exclusivement** les CSS Modules (`.module.css`) et les variables CSS de `src/styles/tokens.css`.
  - **Zéro couleur hex codée en dur**, **zéro CSS global** dans `src/index.css` ou ailleurs.
- **Structure & Isolation anti-conflits** :
  - `src/features/<nom-du-defi>/` : chaque feature autonome (composant + `.module.css` + logique pure + `*.test.tsx`).
  - `src/components/` : composants UI réutilisables (dont `ErrorBoundary`).
  - `src/lib/` : utilitaires et logique métier pure partagée.
  - `src/types/` : types TypeScript partagés.
  - Ne toucher `src/App.tsx` qu'au moment du branchement final (après `git fetch origin && git rebase origin/main`) et envelopper chaque feature avec `<ErrorBoundary label="...">`.
  - Ne jamais modifier `package.json`, `vite.config.ts`, `.github/workflows/appeler-tps-challenge.yml`, `compose.yaml` ou `src/styles/tokens.css` sans PR dédiée et accord de l'équipe (et jamais le workflow Toyota).

---

## 7. 3D (`three`) — Uniquement si requis par le sujet

- `three` n'est **pas** installé par défaut pour éviter du *Muda* et des risques CVE/couverture. Ne l'installer que si un défi de la nuit l'exige.
- En cas d'usage de `three` :
  - Isoler tous les calculs mathématiques, états de scène et configurations dans des fonctions pures testées à 100 % (hors WebGL).
  - Encapsuler le `<canvas>` via `useRef` + `useEffect`, appeler `renderer.dispose()` au cleanup et gérer proprement le redimensionnement (`resize`).
