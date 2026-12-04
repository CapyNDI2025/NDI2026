# Terminal : routes harmonisées, scènes 3D et jeu par aventurier · Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** faire de la version curl de Namib Flow un jeu complet. On crée son perso, qui est validé tout de suite par le QG, on joue sa journée,
puis la sortie avec ses imprévus, puis la nuit, jusqu'à la fin de mission. Chaque écran porte sa scène ASCII 3D, et toutes les routes
suivent le schéma `/aventurier/<n>`.

**Architecture :** trois couches pures et testées, puis leur branchement :
- `server/terminal/3d/` : moteur 3D ASCII et catalogue de scènes, images calculées au démarrage ;
- `server/game/` : règles du jeu, qui réutilisent la logique `src/features/namib-flow` sans la modifier, plus la persistance SQLite
  (table `expedition_runs`) et un service ;
- `server/terminal/` : vues qui assemblent l'encart, la scène et le corps, animées en GET, et branchées sur les deux services.

**Tech Stack :** Node 22 natif (TypeScript exécuté directement), `node:sqlite`, Vitest, oxlint. Aucune dépendance npm.

**Spec :** `docs/superpowers/specs/2026-12-04-terminal-jeu-aventuriers-design.md`

## Global Constraints

- Tout passe par Docker : `docker compose up -d` une fois, puis `docker compose exec -T web npx vitest run <fichier>` et `docker compose exec -T web npm run check`. Jamais de `npm`/`node` sur l'hôte.
- Aucun `any`, `@ts-ignore`, `@ts-expect-error`, `oxlint-disable`, `Math.random`, `console.log`, `TODO`. `readonly` partout. Fonctions ≤ 40 lignes, imbrication ≤ 3, complexité ≤ 12.
- Tests colocalisés `*.test.ts` pour chaque nouveau fichier, couverture ≥ 90 % par fichier.
- Écran terminal : chaque ligne visible ≤ 80 colonnes, texte brut sans HTML (vérifié par `expectTerminalText` de `server/testing/terminal.ts`).
- Saisie utilisateur toujours passée par `clean()` (`server/terminal/ansi.ts`) avant affichage.
- Ne pas modifier `src/features/namib-flow/**`, `src/features/account-lifecycle/**`, `package.json`, `vite.config.ts`, `compose.yaml`, ni `.github/workflows/appeler-tps-challenge.yml`.
- Commits en Conventional Commits, **sans ligne `Co-Authored-By`**, en commits locaux sur `feat/terminal-jeu`. **Aucun push.**
- Lot ≤ 300 lignes hors tests par commit.
- Scène : au plus 36 colonnes × 12 lignes. Animation : 12 images à 125 ms. En HEAD, en POST et avec `?fixe` : image fixe.
- Base : au plus 200 parties, moins de 4 Ko par ligne, 8 événements conservés par partie.

## Review Focus

1. **Nom saisi hostile** (accents, emoji, séquences ANSI, 200 caractères) dans `POST /nouveau` : il est nettoyé, tronqué à 40, et l'écran tient sur 80 colonnes. Test dans la tâche 11.
2. **Action hors de propos** (`avancer` pendant la nuit, `dormir` en pleine sortie, toute action après « Mission accomplie » sauf `recommencer`) : refus lisible en 409, avec les commandes possibles, et l'état n'est pas modifié. Tests dans les tâches 7, 8 et 11.
3. **Paramètre manquant ou inconnu** (`action=reparer` sans `systeme`, `systeme=lune`, `action=voler`) : 400 avec l'exemple de la bonne commande. Tests dans les tâches 7 et 11.
4. **Compte fermé alors qu'une partie existe** : la partie est supprimée au nettoyage, et `/aventurier/<n>/journee` dit que le dossier est fermé, au lieu de planter. Tests dans les tâches 10 et 11.
5. **Sortie redirigée ou client qui raccroche** : `?fixe` et HEAD n'émettent aucune séquence de remontée du curseur, et une déconnexion pendant l'animation arrête le minuteur. Test dans la tâche 4.

---

## Structure des fichiers

| Fichier | Rôle |
|---|---|
| `server/terminal/3d/math.ts` | Vecteurs, rotations, projection |
| `server/terminal/3d/mesh.ts` | Triangles, maillages et primitives (boîte, cylindre, cône, sphère, prisme) |
| `server/terminal/3d/raster.ts` | Rastérisation avec z-buffer vers une grille de cellules, puis texte coloré |
| `server/terminal/3d/scenes.ts` | Catalogue `SceneId` → maillages, et cache des images |
| `server/terminal/view.ts` | Type `View`, composition encart + scène + corps, version fixe et parties animées |
| `server/terminal/stream.ts` | Diffusion animée (remplace `animation.ts`) |
| `server/terminal/aventurier.ts` | Fiche d'un aventurier (remplace `dossier.ts`) |
| `server/terminal/journee.ts` | Cockpit du jour (remplace `mission.ts`) |
| `server/terminal/qg.ts` | Salle du QG |
| `server/terminal/recruit.ts` | `POST /nouveau` : création et validation immédiate |
| `server/game/types.ts` | `RunState`, `GameAction`, `GameResult`… |
| `server/game/random.ts` | Graine et tirages purs |
| `server/game/day.ts` | Plan d'un jour et partie neuve |
| `server/game/cards.ts` | Actions des 6 étapes |
| `server/game/outing.ts` | Sortie, imprévus, erreurs, découvertes |
| `server/game/night.ts` | Nuit, report de la veille, atouts des rôles, recommencer, fin de mission |
| `server/game/score.ts` | Score et rang |
| `server/game/hq.ts` | Interventions du QG |
| `server/game/play.ts` | Lecture du formulaire, aiguillage `applyGameAction`, commandes possibles |
| `server/game/schema.ts` | Garde de type pour relire une ligne |
| `server/game/repository.ts` | Migration 101 et accès SQLite |
| `server/game/service.ts` | Service de jeu |

Supprimés : `server/terminal/animation.ts`, `qrx16.ts`, `mission.ts`, `dossier.ts`, `art/qrx16.gz`, et leurs tests.

---

### Task 1 : maths et primitives 3D

**Files :**
- Create : `server/terminal/3d/math.ts`, `server/terminal/3d/mesh.ts`
- Test : `server/terminal/3d/math.test.ts`, `server/terminal/3d/mesh.test.ts`

**Interfaces :**
- Produces :
  - `type Vec3 = readonly [number, number, number]`
  - `add`, `sub`, `scale(v, k)`, `dot`, `cross`, `normalize`
  - `rotateY(v, angle)`, `rotateX(v, angle)`
  - `interface Triangle { readonly a: Vec3; readonly b: Vec3; readonly c: Vec3 }`
  - `interface Mesh { readonly triangles: readonly Triangle[]; readonly tone: Tone }`
  - `box(size: Vec3, tone: Tone): Mesh`
  - `cylinder(radius, height, segments, tone): Mesh`
  - `cone(radius, height, segments, tone): Mesh`
  - `sphere(radius, rings, segments, tone): Mesh`
  - `prism(profile: readonly (readonly [number, number])[], depth, tone): Mesh` (extrusion d'un profil 2D en z)
  - `translate(mesh, offset: Vec3): Mesh`, `scaleMesh(mesh, k: Vec3): Mesh`
- Toutes les primitives sont centrées sur l'origine, et leurs triangles sont orientés vers l'extérieur (ordre anti-horaire vu de dehors).

- [ ] **Step 1 : écrire les tests qui échouent.**
  - `rotateY([1,0,0], Math.PI/2)` ≈ `[0,0,-1]`, à 1e-9 près.
  - `normalize([3,0,4])` = `[0.6,0,0.8]`.
  - `cross([1,0,0],[0,1,0])` = `[0,0,1]`.
  - `box([2,2,2])` a 12 triangles.
  - `cylinder(1,2,8)` a 32 triangles (8 côtés × 2, plus 8 par disque × 2).
  - Pour chaque primitive, la normale de chaque triangle pointe vers l'extérieur : `dot(normale, centroïde) > 0`.
  - `translate` décale tous les sommets.
- [ ] **Step 2 : lancer** `docker compose exec -T web npx vitest run server/terminal/3d`. Attendu : échec, modules absents.
- [ ] **Step 3 : implémenter** `math.ts` puis `mesh.ts`. La sphère est en anneaux de latitude, et les pôles sont des éventails de triangles.
- [ ] **Step 4 : relancer.** Attendu : tout passe.
- [ ] **Step 5 : committer** `feat(terminal): add 3D math and mesh primitives`.

### Task 2 : rastériseur ASCII

**Files :**
- Create : `server/terminal/3d/raster.ts`
- Test : `server/terminal/3d/raster.test.ts`

**Interfaces :**
- Consumes : tâche 1.
- Produces :
  - `interface Cell { readonly char: string; readonly tone: Tone | null }`
  - `const RAMP = ' .:-=+*#%@'`
  - `interface Camera { readonly distance: number; readonly tilt: number; readonly zoom: number }`
  - `renderGrid(meshes: readonly Mesh[], angle: number, camera: Camera, size: { width: number; height: number }): readonly (readonly Cell[])[]`
  - `gridToLines(grid): readonly string[]` : une chaîne par ligne, chaque suite de cellules de même ton passée une seule fois par `paint`, et le fond en espaces non colorés.

L'algorithme est laissé au constructeur, avec ces valeurs imposées :
- rotation `rotateY(angle)`, puis `rotateX(camera.tilt)` ;
- perspective `x' = zoom·x/(z+distance)` ; les cellules sont deux fois plus hautes que larges, donc l'écran vaut `(width/2 + x'·width/2, height/2 − y'·height/4)` ;
- élimination des faces arrière, z-buffer, remplissage par coordonnées barycentriques ;
- lumière `normalize([-0.5, 0.7, -0.6])` ; intensité de Lambert `max(0, dot)` ; caractère `RAMP[1 + round(intensité·(RAMP.length−2))]`, donc une face éclairée n'est jamais vide.

- [ ] **Step 1 : écrire les tests qui échouent.**
  - `renderGrid([box([1.6,1.6,1.6],'sun')], 0.6, {distance:5, tilt:0.35, zoom:3}, {width:36,height:12})` donne 12 lignes de 36 cellules, avec plus de 10 % de cellules non vides, toutes de ton `'sun'`.
  - Une liste vide donne une grille entièrement `{char:' ', tone:null}`.
  - Deux angles différents donnent deux grilles différentes.
  - `gridToLines` : `visibleWidth(ligne) === 36` pour chaque ligne, et une ligne sans cellule colorée ne contient aucune séquence `\u001b`.
- [ ] **Step 2 : lancer et voir l'échec.**
- [ ] **Step 3 : implémenter `raster.ts`.**
- [ ] **Step 4 : relancer.** Attendu : tout passe.
- [ ] **Step 5 : committer** `feat(terminal): rasterize 3D meshes into shaded ASCII`.

### Task 3 : catalogue des scènes originales

**Files :**
- Create : `server/terminal/3d/scenes.ts`
- Test : `server/terminal/3d/scenes.test.ts`

**Interfaces :**
- Consumes : tâches 1 et 2.
- Produces :
  - `type SceneId = 'robot' | 'camp' | 'helmet' | 'dish' | 'flask' | 'solar' | 'backpack' | 'beacon' | 'rover' | 'snake' | 'storm' | 'sun' | 'moon-tent' | 'helicopter' | 'antenna'`
  - `const SCENE_IDS: readonly SceneId[]`
  - `const FRAME_COUNT = 12`, `SCENE_WIDTH = 36`, `SCENE_HEIGHT = 12`
  - `sceneFrames(id: SceneId): readonly (readonly string[])[]` : 12 images de 12 lignes, calculées au premier appel puis gardées dans une `Map`, sur un tour complet (angle `2π·i/12`).
  - `stillFrame(id): readonly string[]` : la dernière image.

Chaque scène est un assemblage original de primitives avec au moins deux tons. Correspondance avec le tableau des scènes de la spec :

| Écran ou situation | `SceneId` |
|---|---|
| Accueil, QrX16 sur une dune | `robot` |
| Registre | `camp` |
| Fiche | `helmet` |
| QG | `dish` |
| Bilan santé | `flask` |
| Maintenance du camp | `solar` |
| Choix de sortie et paquetage | `backpack` |
| GO/NO-GO | `beacon` |
| Raid | `rover` |
| Imprévus serpent, tempête, coup de chaleur | `snake`, `storm`, `sun` |
| Nuit | `moon-tent` |
| Fin de mission | `helicopter` |
| 404 et messages | `antenna` |

- [ ] **Step 1 : écrire les tests qui échouent.** Pour chaque `SceneId` de `SCENE_IDS` :
  - 12 images, chacune de 12 lignes de largeur visible 36 ;
  - au moins 12 % de caractères non blancs dans chaque image ;
  - au moins 2 tons distincts présents ;
  - l'image 0 diffère de l'image 3 ;
  - et `sceneFrames(id) === sceneFrames(id)` (cache).
- [ ] **Step 2 : lancer et voir l'échec.**
- [ ] **Step 3 : implémenter les 15 scènes.** Une fonction `build<Scene>(): readonly Mesh[]` par scène, plus une table `SceneId → { build, camera }`.
- [ ] **Step 4 : relancer**, puis **regarder** les scènes : `docker compose exec -T web node -e` qui importe `scenes.ts` et affiche `stillFrame` de chaque scène. Retoucher toute scène illisible.
- [ ] **Step 5 : committer** `feat(terminal): model original 3D scenes for every screen`.

### Task 4 : vues et diffusion animée

**Files :**
- Create : `server/terminal/view.ts`, `server/terminal/stream.ts`
- Test : `server/terminal/view.test.ts`, `server/terminal/stream.test.ts`

**Interfaces :**
- Consumes : `sceneFrames`, `stillFrame`, `SceneId` (tâche 3) ; `banner`, `screen` (`layout.ts`) ; `padVisible` (`ansi.ts`).
- Produces :
  - `interface View { readonly subtitle: string; readonly panel: readonly string[]; readonly scene: SceneId; readonly body: readonly string[] }` (encart d'au plus 12 lignes)
  - `const PANEL_WIDTH = 42` (2 de marge + 40 de texte)
  - `composeRows(panel, frame): readonly string[]` : 12 lignes, chacune `padVisible('  ' + panel[i] ?? '', 42) + frame[i]`, soit 78 colonnes
  - `stillText(view): string` : bandeau, ligne vide, `composeRows(panel, stillFrame)`, ligne vide, corps, au format `screen()`
  - `animationParts(view): { head: string; frames: readonly string[]; tail: string }`, où chaque image est `composeRows(...).join('\n')`
  - dans `stream.ts` : `FRAME_DELAY_MS = 125`, `drawFrame(frame: string, first: boolean): string` (même principe que l'actuel `animation.ts`, mais **sans recoloration** puisque les images sont déjà peintes), et `playAnimation(res, parts, delayMs?)` (même contrat que l'actuel)

- [ ] **Step 1 : écrire les tests qui échouent.**
  - `stillText(v)` passe `expectTerminalText` et contient le sous-titre et chaque ligne de l'encart.
  - `animationParts(v).frames.length === 12`, et toutes les images ont 12 lignes.
  - `drawFrame(f, true)` ne contient pas `\u001b[12A`, alors que `drawFrame(f, false)` commence par `\u001b[12A`.
  - `playAnimation` sur une fausse réponse (`EventEmitter` avec `write`, `end`, `writeHead`, `setHeader`, comme dans les tests de `animation.test.ts`) écrit `head`, puis 12 images, puis `tail`. Un `emit('close')` après 2 images arrête l'écriture et résout la promesse.
- [ ] **Step 2 : lancer et voir l'échec.**
- [ ] **Step 3 : implémenter `view.ts` et `stream.ts`.**
- [ ] **Step 4 : relancer.** Attendu : tout passe.
- [ ] **Step 5 : committer** `feat(terminal): compose screens with a side 3D scene and stream it`.

### Task 5 : brancher les vues, supprimer `/qrx16`, harmoniser les routes

**Files :**
- Modify : `server/terminal/handler.ts`, `home.ts`, `team.ts`, `message.ts`, `menu.ts`, `post.ts`, `server/image-contract.test.ts` (son commentaire et le contrôle qui évoquent `/mission`)
- Create : `server/terminal/aventurier.ts`, en déplaçant et renommant `dossierScreen` en `aventurierView`
- Delete : `animation.ts`, `animation.test.ts`, `qrx16.ts`, `qrx16.test.ts`, `art/qrx16.gz`, `mission.ts`, `mission.test.ts`, `dossier.ts`, `dossier.test.ts`
- Test : mettre à jour `handler.test.ts`, `home.test.ts`, `team.test.ts`, `menu.test.ts`, et créer `aventurier.test.ts` à partir de `dossier.test.ts`

**Interfaces :**
- Consumes : tâche 4.
- Produces :
  - `type Screen = (request: ScreenRequest) => View | null` (`ScreenRequest` reste inchangé)
  - `interface Rendered { readonly status: number; readonly view: View }`
  - `messageView(subtitle, lines, tone?, scene: SceneId = 'antenna'): View`
  - `homeView(site, state)`, `teamView(site, state)`, `aventurierView(site, state, account, notice?)` renvoient tous une `View`
  - `commandsFooter(site)` est inchangé
  - le paramètre `?fixe` est lu par `wantsAnimation(method, url): boolean` dans `handler.ts`, qui vaut `true` seulement pour un GET sans `fixe` dans la requête

Routes après cette tâche :
- `''`, `equipe`, `aventurier/<n>` en GET ;
- POST `aventurier/<n>` pour les décisions du QG.

`/mission`, `/qrx16`, `/dossier`, `/postuler` renvoient 404. Le menu `SCREENS` devient :
- « Registre de l'expédition » → `/equipe` ;
- « Fiche de l'aventurier n°1 » → `/aventurier/1` ;
- « Accueil » → `''`.

Les entrées vers la journée et le QG arrivent aux tâches 11 et 12. Scènes : accueil `robot`, registre `camp`, fiche `helmet`, messages `antenna`. Encart de l'accueil : nom de l'appli, ses 3 lignes de présentation (raccourcies à 40 colonnes) et `liveSummary` en deux lignes.

- [ ] **Step 1 : adapter les tests.**
  - `handler.test.ts` : GET `/` avec un User-Agent curl et `?fixe` → 200, aucune séquence `\u001b[12A`.
  - GET `/` sans `fixe` → la réponse contient `\u001b[12A`, avec `frameDelayMs: 0`.
  - GET `/mission`, `/qrx16`, `/dossier/1` → 404.
  - GET `/aventurier/1?fixe` → 200 et contient le nom du dossier n°1.
  - POST `/aventurier/1 -d action=examiner` sur un dossier soumis → 200, sans animation.
  - HEAD `/equipe` → image fixe.
  - Les tests d'écran appellent `stillText(view)` puis `expectTerminalText`.
- [ ] **Step 2 : lancer et voir les échecs.**
- [ ] **Step 3 : implémenter.** Dans le handler : `render()` renvoie `Rendered` ; GET animé → `playAnimation(res, animationParts(view), frameDelayMs)` ; sinon `sendText(res, status, stillText(view))`. `handlePost` reconnaît `aventurier/<n>` à la place de `dossier/<n>` et ne gère plus `postuler`.
- [ ] **Step 4 : lancer** `docker compose exec -T web npm run check`. Attendu : lint, typage, couverture et build au vert.
- [ ] **Step 5 : committer** `refactor(terminal): harmonize routes under /aventurier and give every screen a 3D scene`.

### Task 6 : types du jeu, graine et plan du jour

**Files :**
- Create : `server/game/types.ts`, `server/game/random.ts`, `server/game/day.ts`
- Test : `server/game/random.test.ts`, `server/game/day.test.ts`

**Interfaces :**
- Consumes : types et `createInitialMissionState` de `src/features/namib-flow`, `ExpeditionRole` de `account-lifecycle/types.ts`.
- Produces dans `types.ts` :
  - `type IncidentType = 'snake' | 'storm' | 'heatstroke' | 'battery' | 'deadman'`
  - `interface PlannedIncident { readonly atPct: 45 | 70 | 95; readonly type: IncidentType }`
  - `interface ActiveIncident { readonly type: IncidentType; readonly mistakes: number; readonly device: 'radio' | 'qrx16' | null }`
  - `type Phase = 'cards' | 'outing' | 'day-over' | 'mission-over'`
  - `type Outcome = 'none' | 'success' | 'postponed' | 'evacuated' | 'rescued'`
  - `interface Discovery { readonly label: string; readonly points: number }`
  - `interface RunStats { readonly daysLived: number; readonly outingsDone: number; readonly discoveries: readonly string[]; readonly incidentsHandled: number; readonly evacuations: number; readonly points: number }`
  - `interface RunState { readonly version: 1; readonly accountId: string; readonly seed: number; readonly role: ExpeditionRole; readonly day: number; readonly totalDays: number; readonly phase: Phase; readonly mission: NamibMissionState; readonly pending: readonly PlannedIncident[]; readonly incident: ActiveIncident | null; readonly outcome: Outcome; readonly condition: { readonly fatigue: FatigueLevel; readonly hydration: HydrationLevel }; readonly hqUsed: { readonly resupply: boolean; readonly helico: boolean }; readonly stats: RunStats }`
  - `interface GameResult { readonly run: RunState; readonly accepted: boolean; readonly message: string }`
- Produces dans `random.ts` :
  - `seedOf(text: string): number` : FNV-1a 32 bits
  - `roll(seed: number, day: number, salt: number): number` : réel dans [0, 1[, pur ; par exemple un mélange de type mulberry32 sur `seed ^ imul(day, 0x9e3779b1) ^ imul(salt, 0x85ebca6b)`
  - `pick<T>(items: readonly T[], r: number): T`
- Produces dans `day.ts` :
  - `interface DayPlan { readonly weather: WeatherState; readonly anomalies: readonly string[]; readonly recon: readonly PlannedIncident[]; readonly raid: readonly PlannedIncident[]; readonly reconFind: Discovery; readonly raidFind: Discovery }`
  - `planDay(seed: number, day: number): DayPlan`
  - `newRun(input: { readonly accountId: string; readonly role: ExpeditionRole; readonly totalDays: number }, nowIso: string): RunState`

Valeurs imposées pour `planDay` :
- air entre 34 et 47 °C, sol = air + 20, vent entre 8 et 40 km/h, humidité entre 8 et 30 % ;
- risque `critical` si vent ≥ 36 ou air ≥ 46, sinon `elevated` si air ≥ 42, sinon `normal` ;
- `stormImminent` toujours faux au matin, `forecastSummary` construit à partir des valeurs ;
- anomalies : 0 à 2 identifiants distincts parmi `solar`, `wind`, `qrx16`, `ch2019` ;
- recon : 0 ou 1 imprévu (probabilité 0,5) ; raid : 1 à 3 imprévus à des paliers `45`, `70`, `95` distincts, triés ;
- découvertes tirées dans une liste d'au moins 8 (fossile de welwitschia, éclat de météorite, oasis cachée, gravure rupestre, nid de vautours, rose des sables, squelette d'oryx, geode) ; une recon rapporte 10 points, un raid 40.

Valeurs imposées pour `newRun` :
- `day: 1`, `phase: 'cards'`, `outcome: 'none'`, `condition: { fatigue: 'fresh', hydration: 'good' }`, statistiques à zéro, et `seed = seedOf(accountId)` ;
- `mission` = `createInitialMissionState(nowIso)`, avec `dayNumber: 1`, la météo et les anomalies de `planDay(seed, 1)` (système concerné en `anomaly`, les autres en `ok`), le paquetage décoché, et un seul événement « Jour 1/<total> : arrivée au camp de base. ».

- [ ] **Step 1 : écrire les tests qui échouent.**
  - `seedOf('a') === seedOf('a')` et `seedOf('a') !== seedOf('b')`.
  - `roll` est toujours dans [0, 1[ sur 1 000 tirages, et donne la même valeur pour les mêmes arguments.
  - `planDay(s, d)` est égal à lui-même.
  - Sur les jours 1 à 200 d'une graine, toutes les bornes sont respectées, au moins un jour est `critical`, au moins un jour a 2 anomalies, `raid.length` est dans [1, 3], `recon.length ≤ 1`.
  - `newRun` : `mission.dayNumber === 1`, les anomalies correspondent au plan, `mission.events.length === 1`.
- [ ] **Step 2 : lancer et voir l'échec.**
- [ ] **Step 3 : implémenter.**
- [ ] **Step 4 : relancer.** Attendu : tout passe.
- [ ] **Step 5 : committer** `feat(game): seed each adventurer's days deterministically`.

### Task 7 : actions des étapes de la journée

**Files :**
- Create : `server/game/cards.ts`
- Test : `server/game/cards.test.ts`

**Interfaces :**
- Consumes : tâche 6 ; `applyHealthUpdate`, `resolveCampSystem`, `selectExpeditionProfile`, `togglePhysicalItem`, `restoreConnectedDevice`, `validateCurrentCard`, `continueToNextCard`, `canValidateCurrentCard`, `postponeExpedition`, `acknowledgeAlert` de namib-flow.
- Produces dans `types.ts` (ajout) :
  ```ts
  type GameAction =
    | { readonly kind: 'sante'; readonly fatigue: FatigueLevel; readonly hydration: HydrationLevel }
    | { readonly kind: 'valider' } | { readonly kind: 'reporter' } | { readonly kind: 'avancer' }
    | { readonly kind: 'acquitter' } | { readonly kind: 'vivant' } | { readonly kind: 'dormir' } | { readonly kind: 'recommencer' }
    | { readonly kind: 'reparer'; readonly system: string }
    | { readonly kind: 'sortie'; readonly profile: ExpeditionProfileId }
    | { readonly kind: 'cocher'; readonly item: string }            // id ou 'tout'
    | { readonly kind: 'recharger'; readonly device: 'smartphone' | 'radio' | 'qrx16' }
    | { readonly kind: 'evacuer'; readonly to: EvacuationDestination }
  ```
- Produces dans `cards.ts` : `applyCardAction(run: RunState, action: GameAction, nowIso: string): GameResult`, appelée seulement quand `run.phase === 'cards'`.

Règles :
- **`sante`** : refusé si la saisie est meilleure que `run.condition` (ordre fresh < tired < exhausted, good < moderate < low). Message : « QrX16 mesure plutôt : <fatigue>, hydratation <…>. » Sinon on applique `applyHealthUpdate`.
- **`acquitter`** : accepté à toute étape si `mission.activeAlert` existe.
- **`valider`** : si `canValidateCurrentCard` bloque, ou si un `activeAlert` est en cours, on refuse avec le motif. Sinon on applique `validateCurrentCard` puis `continueToNextCard`. Au passage de `go-no-go` à `raid-cockpit` : `phase: 'outing'`, et `pending` vaut `plan.recon` ou `plan.raid` selon `mission.expeditionProfile` (avec `planDay(run.seed, run.day)`).
- **`reparer`** : système inconnu ou déjà `ok` → refus. **`sortie`** : seulement à l'étape `expedition-select`. **`cocher`** : `tout` coche tous les objets non cochés, sinon l'objet nommé (refus s'il est inconnu) ; seulement à l'étape `pack-check`. **`recharger`** : seulement à l'étape `pack-check`.
- **`reporter`** : seulement à l'étape `go-no-go`. On applique `postponeExpedition`, puis `phase: 'day-over'`, `outcome: 'postponed'`.
- Toute autre action → refus « Pas maintenant : <étape en cours>. »
- Un refus renvoie toujours `accepted: false` avec le `run` inchangé.

- [ ] **Step 1 : écrire les tests qui échouent.** Partir de `newRun({accountId:'acc-1', role:'explorer', totalDays:7}, ISO)`.
  - Le parcours complet d'une journée sans anomalie (en forçant le plan avec un `run` construit) atteint `phase: 'outing'`.
  - `valider` en maintenance avec une anomalie → refus dont le message contient le libellé du système.
  - `reparer` d'un système inconnu → refus.
  - `sante` « frais » alors que `condition.fatigue === 'exhausted'` → refus.
  - `avancer` pendant `cards` → refus et `run` identique (`toBe`).
  - `reporter` au GO/NO-GO → `day-over` et `postponed`.
  - `cocher&objet=tout` coche les 4 objets.
- [ ] **Step 2 : lancer et voir l'échec.**
- [ ] **Step 3 : implémenter.** Une table `kind → gestionnaire`, pour rester sous la complexité 12.
- [ ] **Step 4 : relancer.** Attendu : tout passe.
- [ ] **Step 5 : committer** `feat(game): play the six morning steps from curl actions`.

### Task 8 : sortie, imprévus et découvertes

**Files :**
- Create : `server/game/outing.ts`
- Test : `server/game/outing.test.ts`

**Interfaces :**
- Consumes : tâches 6 et 7 ; `advanceRaidStep`, `injectAlert`, `injectCriticalBattery`, `startDeadManSwitch`, `confirmExplorerAlive`, `acknowledgeAlert`, `triggerEvacuation`, `restoreConnectedDevice`.
- Produces : `applyOutingAction(run, action, nowIso): GameResult`, quand `run.phase === 'outing'`.

Règles :
- **`avancer` sans imprévu actif** : `advanceRaidStep`, appliqué **deux fois** si le rôle est `explorer` et le profil `raid-4d`. Ensuite, le premier `pending` dont `atPct ≤ raidProgressPct` est retiré et déclenché :
  - `snake`, `storm`, `heatstroke` → `injectAlert` ;
  - `battery` → `injectCriticalBattery`, avec un appareil tiré par `roll(seed, day, 7)` entre `radio` et `qrx16` ;
  - `deadman` → `startDeadManSwitch` ;
  - dans tous les cas, `incident = { type, mistakes: 0, device }`.
  - Si la progression atteint 100 sans imprévu : `outcome: 'success'`, `phase: 'day-over'`, `outingsDone + 1`, la découverte (`reconFind` ou `raidFind`) est ajoutée à `stats.discoveries`, et ses points sont ajoutés (doublés pour `scientist`).
- **Bonne réponse** :
  - `acquitter` pour `snake`, `storm` ou `heatstroke` ;
  - `vivant` pour `deadman` ;
  - `recharger&appareil=<incident.device>` pour `battery`, avec un recul d'un palier (`raidProgressPct − 25`, au moins 20).
  - Effet : on applique la fonction namib-flow, puis `incident: null` et `incidentsHandled + 1`.
- **`evacuer`** : `triggerEvacuation`, puis `outcome: 'evacuated'`, `phase: 'day-over'`, `evacuations + 1`, `incident: null`.
- **Toute autre action pendant un imprévu** : refus et `mistakes + 1`. Le `run` renvoyé porte l'erreur (`accepted: false`). Exception pour un `medic` sur `heatstroke` : la première erreur n'est pas comptée. À 2 erreurs, QrX16 évacue lui-même : même effet que `evacuer&vers=camp`, avec le message « QrX16 a déclenché l'évacuation (SOS). ».
- **Toute autre action sans imprévu** (sauf `avancer` et `evacuer`) : refus sans effet.

- [ ] **Step 1 : écrire les tests qui échouent.**
  - Un raid avec `pending: [{atPct:45,type:'snake'}]` : `avancer` ×1 → `incident.type === 'snake'` et `mission.activeAlert` existe ; `avancer` → refus et `mistakes === 1` ; `acquitter` → `incident === null` et `incidentsHandled === 1` ; puis `avancer` jusqu'à 100 → `success`, une découverte, et des points égaux à `raidFind.points`.
  - Deux erreurs → `evacuated`, `evacuations === 1`.
  - Un `medic` avec `heatstroke` : 2 erreurs → seulement `mistakes === 1`.
  - `battery` : `recharger` du mauvais appareil → erreur ; du bon → la progression recule de 25.
  - Un `explorer` en raid avance de 50 par action.
  - Un `scientist` double les points.
  - `dormir` pendant la sortie → refus.
- [ ] **Step 2 : lancer et voir l'échec.**
- [ ] **Step 3 : implémenter.**
- [ ] **Step 4 : relancer.** Attendu : tout passe.
- [ ] **Step 5 : committer** `feat(game): run outings with seeded incidents, mistakes and discoveries`.

### Task 9 : nuit, fin de mission, score, QG et aiguillage

**Files :**
- Create : `server/game/night.ts`, `server/game/score.ts`, `server/game/hq.ts`, `server/game/play.ts`
- Test : un `*.test.ts` colocalisé pour chacun

**Interfaces :**
- Consumes : tâches 6 à 8.
- Produces :
  - `sleep(run, nowIso): RunState` (dans `night.ts`, appelée seulement en `day-over`)
  - `restart(run, nowIso): RunState` = `newRun` avec les mêmes `accountId`, `role` et `totalDays`
  - `score(stats: RunStats): number`
  - `rank(points: number): string`
  - `type HqAction = 'ravitailler' | 'helico'`
  - `applyHqAction(run, action: HqAction, nowIso): GameResult`
  - dans `play.ts` :
    - `parseGameAction(form: URLSearchParams): GameAction | { readonly error: string }`
    - `parseHqAction(form): { readonly action: HqAction; readonly number: string } | { readonly error: string }`
    - `applyGameAction(run, action, nowIso): GameResult`
    - `interface ActionHint { readonly label: string; readonly form: string }`
    - `availableActions(run): readonly ActionHint[]`

Règles de `sleep` :
- Jours ajoutés : 4 si la sortie était un raid (`mission.expeditionProfile === 'raid-4d'` et `outcome` vaut `success`, `evacuated` ou `rescued`), sinon 1. `daysLived` augmente du même nombre.
- Si `day + ajout > totalDays` : `day = totalDays`, `phase: 'mission-over'`. Sinon : `phase: 'cards'`, et une nouvelle mission prend la météo et les anomalies de `planDay(seed, nouveauJour)`, `currentCard: 'health-check'`, le paquetage décoché, `raidProgressPct: 0`, `activeAlert: null`, la sécurité « homme mort » et l'évacuation remises à zéro, et les **8 derniers événements** conservés, plus « Jour X/total ».
- `condition` du lendemain :

  | Sortie de la veille | État au réveil |
  |---|---|
  | `postponed` | fresh/good |
  | `success` en recon | fresh/good |
  | `success` en raid | tired/moderate |
  | `evacuated` | exhausted/low |
  | `rescued` | tired/moderate |

  Un `medic` n'est jamais `exhausted` (on le plafonne à `tired`).
- Batteries : −15 par appareil (−7 pour `logistician`), au moins 5 ; statut `anomaly` sous 25.
- Remise à zéro : `hqUsed`, `outcome: 'none'`, `pending: []`.

Règles du score et du rang :
- `score = points + 15·incidentsHandled + 5·daysLived − 20·evacuations`, au moins 0.
- Rang : moins de 50 → « Bleu du désert », moins de 150 → « Éclaireur », moins de 300 → « Pisteur », sinon « Maître des dunes ».

Règles du QG :
- `ravitailler` : une fois par jour, refusé en `mission-over`. Toutes les batteries à 100 % et `ok`, eau et vivres cochés, et l'événement « Largage du QG reçu ».
- `helico` : seulement si `incident !== null`. On efface l'alerte (`acknowledgeAlert` et `confirmExplorerAlive`), puis `incident: null`, `outcome: 'rescued'`, `phase: 'day-over'`, et l'événement « Hélicoptère du QG ».
- Les deux : une fois par jour et par type (`hqUsed`).

Règles de `play.ts` :
- `parseGameAction` lit `action` et convertit les valeurs françaises :
  - `fatigue` : `frais`, `fatigue`, `epuise` ;
  - `hydratation` : `bonne`, `moyenne`, `faible` ;
  - `profil` : `reco` → `recon-3h`, `raid` → `raid-4d` ;
  - `objet` : `eau` → `water`, `vivres` → `food`, `connectique` → `connectors`, `secours` → `first-aid`, `tout` ;
  - `appareil` : `smartphone`, `radio`, `qrx16` ;
  - `vers` : `camp`, `heliport` → `helipad` ;
  - `systeme` : identifiant brut, passé par `clean()`.

  Une valeur manquante ou inconnue donne `{ error: '<exemple de la bonne commande>' }`. Les tables passent par une `Map`, pour que `constructor` ne soit jamais pris pour une valeur.
- `applyGameAction` aiguille :
  - `recommencer` vers `restart`, accepté dans toutes les phases ;
  - en `mission-over`, tout le reste est refusé (« Mission accomplie : … recommencer ») ;
  - `cards` → `applyCardAction`, `outing` → `applyOutingAction` ;
  - en `day-over`, seul `dormir` est accepté (`sleep`).
- `availableActions` liste, pour la phase et l'étape en cours, uniquement les commandes acceptées maintenant, avec leurs valeurs prêtes. Par exemple, une ligne `reparer&systeme=<id>` par anomalie.

- [ ] **Step 1 : écrire les tests qui échouent.**
  - `sleep` après une recon réussie au jour 1 sur 7 → jour 2 et `cards`.
  - Après un raid au jour 5 sur 7 → `mission-over` et jour 7.
  - Batteries d'un `logistician` à −7.
  - Un `medic` évacué se réveille `tired`.
  - `score({points:40, incidentsHandled:2, daysLived:3, evacuations:1, …}) === 65`.
  - `rank(65) === 'Éclaireur'`.
  - `ravitailler` deux fois le même jour → second refus.
  - `helico` sans imprévu → refus.
  - `parseGameAction(new URLSearchParams('action=reparer'))` a une `error` contenant `systeme=`.
  - `action=constructor` → `error`.
  - Pour chaque `ActionHint` d'`availableActions` dans un état de chaque phase, `applyGameAction(run, parseGameAction(new URLSearchParams(hint.form)))` est accepté. C'est le test clé : aucune commande proposée n'est refusée.
  - `applyGameAction` en `mission-over` avec `avancer` → refus ; avec `recommencer` → jour 1.
- [ ] **Step 2 : lancer et voir l'échec.**
- [ ] **Step 3 : implémenter les quatre fichiers.**
- [ ] **Step 4 : relancer.** Attendu : tout passe.
- [ ] **Step 5 : committer** `feat(game): add nights, mission end, scoring and HQ interventions`.

### Task 10 : persistance et service de jeu

**Files :**
- Create : `server/game/schema.ts`, `server/game/repository.ts`, `server/game/service.ts`
- Modify : `server/main.ts` (création du service, nettoyage au démarrage et dans le minuteur existant), `server/testing/terminal.ts` (ajout de `liveGame(lifecycle)` sur la même base en mémoire)
- Test : `schema.test.ts`, `repository.test.ts`, `service.test.ts`, `server/main.test.ts` (adapté)

**Interfaces :**
- Consumes : `migrate`, `transaction` (`server/db/database.ts`), tâches 6 à 9, `Account` du cycle de vie.
- Produces :
  - `GAME_MIGRATIONS: readonly Migration[]` = `[{ id: 101, name: 'expedition_runs', sql: <la table de la spec> }]` (101, pour ne jamais croiser les migrations du cycle de vie)
  - `MAX_RUNS = 200`, `KEPT_EVENTS = 8`
  - `isRunState(value: unknown): value is RunState` (vérifie `version === 1` et les champs de premier niveau)
  - `interface RunRepository { readonly all: () => readonly RunState[]; readonly save: (run: RunState, at: number) => void; readonly remove: (accountId: string) => void }`
  - `createRunRepository(db: DatabaseSync): RunRepository` : migre à la création ; `save` tronque `mission.events` à 8, fait un `INSERT … ON CONFLICT(account_id) DO UPDATE` et, s'il s'agit d'une nouvelle ligne et que le compte dépasse 200, supprime la ligne au plus petit `updated_at` (dans la même transaction) ; `all` ignore et supprime chaque ligne illisible avec `console.warn('[game] partie illisible recréée', accountId)`.
  - `interface GameService { readonly find: (accountId: string) => RunState | null; readonly preview: (account: Account, now: number) => RunState; readonly play: (account: Account, action: GameAction, now: number) => GameResult; readonly hq: (accountId: string, action: HqAction, now: number) => GameResult | null; readonly all: () => readonly RunState[]; readonly prune: (activeIds: ReadonlySet<string>) => void }`
  - `createGameService(repository: RunRepository): GameService` : état en mémoire, une `Map` chargée depuis `all()`, et toujours **la sauvegarde avant la mise à jour en mémoire**. `play` crée la partie si elle manque, avec `totalDays = max(1, round((missionEnd − missionStart)/DAY_MS))` et le rôle de la demande, puis applique l'action et sauvegarde même si elle est refusée, quand le `run` a changé (cas d'une erreur comptée). `preview` ne sauvegarde rien.
  - `activeAccountIds(state: LifecycleState): ReadonlySet<string>` (statuts `active` et `closure_scheduled`), exporté depuis `service.ts`

- [ ] **Step 1 : écrire les tests qui échouent.**
  - Une partie relue après `save` est égale (`toEqual`) à la partie tronquée à 8 événements.
  - Avec 201 parties sauvées dans l'ordre, la première a disparu et il en reste 200.
  - Une ligne `data='{'` insérée à la main est ignorée par `all()` et supprimée.
  - `preview` ne crée aucune ligne.
  - `play` crée puis fait avancer la partie.
  - Une erreur comptée pendant un imprévu est persistée.
  - `prune(new Set())` supprime tout.
  - La ligne JSON d'une partie au jour 30 avec 8 événements pèse moins de 4 096 octets.
- [ ] **Step 2 : lancer et voir l'échec.**
- [ ] **Step 3 : implémenter**, puis brancher dans `main.ts`. On crée `const game = createGameService(createRunRepository(db))`, on appelle `game.prune(activeAccountIds(service.snapshot().state))` au démarrage et à chaque tick (dans le même `setInterval`), et on passe `game` à `createTerminal`. `TerminalDeps` reçoit `readonly game: GameService`, ce qui oblige à mettre à jour les tests du handler avec `liveGame`.
- [ ] **Step 4 : lancer** `docker compose exec -T web npm run check`. Attendu : vert.
- [ ] **Step 5 : committer** `feat(game): persist one small run per adventurer in SQLite`.

### Task 11 : écran Journée, actions de jeu et création de perso

**Files :**
- Create : `server/terminal/journee.ts`, `server/terminal/recruit.ts`
- Modify : `handler.ts` (route `aventurier/<n>/journee` en GET), `post.ts` (POST `aventurier/<n>/journee` et POST `nouveau`), `actions.ts` (`requestFromForm` lit `jours=` de 3 à 30, 7 par défaut, et la mission commence aujourd'hui), `menu.ts`
- Test : `journee.test.ts`, `recruit.test.ts`, `handler.test.ts`, `actions.test.ts`

**Interfaces :**
- Consumes : `GameService` (tâche 10), `availableActions`, `parseGameAction`, `score`, `rank` (tâche 9), `View` (tâche 4).
- Produces :
  - `journeeView(site: string, state: LifecycleState, account: Account, run: RunState | null, notice?: readonly string[]): View`. Avec `run === null` et un compte non actif : écran d'attente du QG avec `decisionEntries`. Avec un compte actif sans partie, le handler passe `game.preview(account, now)`.
  - `sceneForRun(run: RunState): SceneId` :
    - un imprévu donne sa scène (`snake`, `storm`, `sun`, `battery` → `antenna`, `deadman` → `beacon`) ;
    - `cards` donne la scène de l'étape (`flask`, `solar`, `backpack`, `backpack`, `beacon`) ;
    - `outing` → `rover`, `day-over` → `moon-tent`, `mission-over` → `helicopter`.
  - `recruit(site, lifecycle: WriteService, game: GameService, form): Rendered` : `requestFromForm` → `submit` → `dispatch(start_review)` → `dispatch(approve)` au nom de `adminId`. Ensuite `game.play(account, { kind: 'valider' } …)` est **interdit** (ce serait jouer à la place du joueur) : on crée la partie avec un `game.play(account, { kind: 'recommencer' }, now)`, qui donne le jour 1. La réponse est `journeeView` avec l'avis « Perso créé : aventurier n°<n>, validé par le QG. », en 201.

Contenu de `journeeView` :
- sous-titre : `<nom> · Jour J/total` ;
- encart : rôle et son atout, étape ou phase, score et rang, scène `sceneForRun` ;
- corps : la consigne de QrX16 (`getMascotGuidance(run.mission)`, sauf en `mission-over`), le bloc d'état de la phase (cards : conditions et camp, en reprenant les helpers `conditions`, `camp` et `decisionLines` de l'ancien `mission.ts`, supprimé à la tâche 5 et lisible via `git show feat/terminal-qrx16:server/terminal/mission.ts` ; outing : jauge de progression et imprévu actif avec ses consignes `activeAlert.actions` ; day-over : bilan de la journée ; mission-over : bilan complet et rang), puis « Que faire maintenant » (`menuLines` sur `availableActions`, chemin `/aventurier/<n>/journee`), et les 5 derniers événements ;
- `SCREENS` reçoit « Jouer la journée de l'aventurier n°1 » → `/aventurier/1/journee`.

Codes de réponse du POST sur la journée :

| Situation | Code |
|---|---|
| Action acceptée | 200 |
| Formulaire invalide | 400 |
| Action refusée | 409, l'écran affiche le message en rouge **et** les commandes possibles |
| Compte non actif | 409 |
| Numéro inconnu | 404 |

- [ ] **Step 1 : écrire les tests qui échouent** (`handler.test.ts`, avec `liveService` et `liveGame`).
  - `POST /nouveau -d "nom=Ada Lovelace&role=science&jours=5"` → 201, le corps contient « Jour 1/5 » et « validé par le QG », et le compte est `active` dans le service.
  - `POST /nouveau` avec un nom de 200 caractères contenant `\u001b[31m` et un emoji → l'écran passe `expectTerminalText` et ne contient pas `\u001b[31m` brut issu de la saisie.
  - `jours=99` → 400.
  - `GET /aventurier/<n>/journee?fixe` sur un compte actif sans partie → 200, et aucune partie n'est créée (`game.find === null`).
  - Une partie complète au curl, en boucle sur la première commande proposée par l'écran (lue dans le corps avec une regex `-d "([^"]+)"`), jusqu'à « Mission accomplie » pour `jours=3`, en 200 requêtes au plus. Chaque réponse fait 200.
  - `-d "action=voler"` → 400.
  - `-d "action=dormir"` au matin → 409, et l'écran contient « Que faire maintenant ».
  - Un dossier soumis → la journée affiche l'attente du QG avec `action=examiner`.
  - Un compte fermé (horloge avancée après une fermeture programmée) → 409 « dossier fermé ».
- [ ] **Step 2 : lancer et voir l'échec.**
- [ ] **Step 3 : implémenter.**
- [ ] **Step 4 : lancer** `docker compose exec -T web npm run check`. Attendu : vert.
- [ ] **Step 5 : committer** `feat(terminal): create a character and play its days from curl`.

### Task 12 : salle du QG, registre et fiche enrichis

**Files :**
- Create : `server/terminal/qg.ts`
- Modify : `handler.ts` (GET `qg`), `post.ts` (POST `qg`), `team.ts` (colonnes JOUR et ÉTAPE), `aventurier.ts` (bloc « Partie » : jour, score, rang, découvertes, et commande pour jouer), `menu.ts`
- Test : `qg.test.ts`, `team.test.ts`, `aventurier.test.ts`, `handler.test.ts`

**Interfaces :**
- Consumes : `GameService`, `applyHqAction` via `game.hq`, `parseHqAction`, `score`, `rank`.
- Produces :
  - `qgView(site, state, runs: readonly RunState[], notice?): View`, scène `dish` ;
  - l'encart compte les parties en cours, en sortie et avec un imprévu actif ;
  - le corps contient « Imprévus en cours » (aventurier, type, erreurs, et les commandes `helico` prêtes), puis « Classement » (top 10 par score : n°, nom, jour/total, score, rang), puis « Interventions » (`action=ravitailler&aventurier=<n>`) ;
  - le POST `qg` avec un numéro inconnu ou sans partie donne 404, une intervention refusée 409, sinon 200 avec `qgView` et l'avis.

Colonnes du registre : `N°`, `MEMBRE`, `RÔLE`, `STATUT`, `JOUR` (`3/7` ou `—`), `ÉTAPE` (libellé court de la phase ou de l'étape), sur 78 colonnes au plus. `SCREENS` final :
- Registre → `/equipe` ;
- Salle du QG → `/qg` ;
- Fiche n°1 → `/aventurier/1` ;
- Journée n°1 → `/aventurier/1/journee` ;
- Accueil → `''`.

- [ ] **Step 1 : écrire les tests qui échouent.**
  - Une partie en imprévu apparaît dans `/qg` avec sa commande `helico`.
  - `POST /qg -d "action=helico&aventurier=<n>"` → 200, puis la journée de cet aventurier affiche `day-over`.
  - Un second `ravitailler` le même jour → 409.
  - `/equipe` montre `1/7` pour une partie neuve et `—` sans partie.
  - Chaque écran passe `expectTerminalText`.
- [ ] **Step 2 : lancer et voir l'échec.**
- [ ] **Step 3 : implémenter.**
- [ ] **Step 4 : lancer** `docker compose exec -T web npm run check`. Attendu : vert.
- [ ] **Step 5 : committer** `feat(terminal): add the HQ room, leaderboard and game progress in the register`.

### Task 13 : accueil « Comment jouer », vérification finale

**Files :**
- Modify : `server/terminal/home.ts` et `home.test.ts`

**Interfaces :**
- Consumes : tout ce qui précède.
- Produces : `homeView` avec une section « Comment jouer », puis « Créer son perso » (la commande `/nouveau` avec `nom=Ada Lovelace&role=science&jours=7`), puis les commandes. La suggestion de décision du QG (`actionEntries`) est retirée, puisque les persos sont validés automatiquement.

Texte imposé de « Comment jouer » (une ligne par élément, 76 colonnes au plus) :
1. « Créez votre perso : le QG valide aussitôt son dossier. »
2. « Chaque matin, 6 étapes : santé, camp, sortie, paquetage, GO/NO-GO, départ. »
3. « En sortie, des imprévus surgissent : serpent, tempête, chaleur, batterie… »
4. « Répondez juste : deux erreurs, et QrX16 vous évacue. »
5. « Le soir, dormez : chaque aventurier vit son propre jour, à son rythme. »
6. « Découvertes et imprévus maîtrisés font votre score. Le QG veille sur /qg. »

- [ ] **Step 1 : écrire le test qui échoue.** `stillText(homeView(...))` contient les 6 lignes, ainsi que `/nouveau`, et passe `expectTerminalText`.
- [ ] **Step 2 : lancer et voir l'échec.**
- [ ] **Step 3 : implémenter.**
- [ ] **Step 4 : vérification complète.**
  - `docker compose exec -T web npm run check` passe au vert.
  - Puis, avec le service `web` lancé, jouer à la main : `curl -sL localhost:<port>/`, `curl -sL -d "nom=Test&role=exploration&jours=3" localhost:<port>/nouveau`, puis quelques actions de `/aventurier/<n>/journee`, et vérifier à l'œil l'animation, les 80 colonnes et les scènes.
- [ ] **Step 5 : committer** `feat(terminal): explain how to play on the home screen`.
