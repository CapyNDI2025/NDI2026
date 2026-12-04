# Jour 1 → Dernier jour — Plan d'implémentation

> **Pour les agents :** sous-skill requis : `superpowers:subagent-driven-development`. Chaque tâche = 1 branche courte + 1 PR (règles `AGENTS.md`). Les étapes utilisent des cases à cocher (`- [ ]`).

**Goal :** gérer le cycle de vie complet d'un compte de membre d'expédition (demande → validation par le QG → activation guidée → fermeture programmée RGPD), intégré au sujet national 2018 « assistance numérique d'un explorateur en conditions extrêmes ».

**Architecture :** logique métier en fonctions pures (`src/features/account-lifecycle/*.ts`, horloge et identifiants injectés), composants React fins (`components/`), persistance derrière l'interface `LifecycleStore`. L'adaptateur navigateur (`localStorage` + `BroadcastChannel`) donne le temps réel entre onglets ; un backend pourra le remplacer sans toucher au reste.

**Tech Stack :** React 19, TypeScript 7 strict, Vite 8, Vitest 5 + Testing Library, CSS Modules + `src/styles/tokens.css`, `lucide-react`. Aucune nouvelle dépendance.

**Spec :** énoncé FläktGroup « Jour 1 → Dernier jour » (nuitdelinfo.com) :
- arrivée en plusieurs étapes, validée par un autre rôle : accepté / refusé / en attente, mise en pause possible ;
- suivi en temps réel côté demandeur : envoyée, en cours, en pause, validée ;
- récapitulatif envoyé aux personnes concernées à l'activation (identifiant, accès, prochaines étapes), puis prise en main guidée ;
- départ maîtrisé : fermeture programmée avec échéance, choix de durée de conservation (standard / longue), rappel avant fermeture définitive ;
- parcours accessible : clavier, lecteur d'écran, contrastes ;
- quelques lignes expliquant les choix de conception.

Restitution : vidéo ou GIF de 2 min max, lien de l'application, 2 comptes de test (membre + admin), paragraphe de choix.

## Global Constraints

- Contrat partagé : `src/features/account-lifecycle/types.ts`, ne pas le modifier hors PR dédiée.
- Constantes : `config.ts` (`RETENTION_DAYS` 30 / 365, `REMINDER_BEFORE_MS` = 2 j, `MIN_CLOSURE_DELAY_MS` = 3 j, `ONBOARDING_STEP_IDS` : les 4 étapes de prise en main). Libellés FR : `labels.ts`. Dates : `format.ts`.
- Styles communs : `shared.module.css` (`panel`, `stack`, `row`, `title`, `muted`, `button`, `primary`, `field`, `label`, `input`, `error`, `badge`, `srOnly`). Réutiliser ces classes plutôt que de les dupliquer. Un `.module.css` propre au composant ne contient que ce qui lui est spécifique.
- Fixtures de test partagées : `src/test/lifecycle-fixtures.ts` (`NOW`, `ADMIN`, `LEAD`, `STAFF`, `ADMIN_ACTOR`, `LEAD_ACTOR`, `SYSTEM_ACTOR`, `makeRequest`, `makeAccount`, `memberActor`, `makeState`). Ne pas recréer de fabriques équivalentes.
- Imports avec extension explicite (`./types.ts`, `./X.tsx`). `import type` pour les types (`verbatimModuleSyntax`). Pas d'`enum` (`erasableSyntaxOnly`).
- Zéro `Math.random`, `any`, `!` hors tests, `TODO`, `console.log`, couleur hex, `dangerouslySetInnerHTML`, `key={index}`. Props en `readonly`. Pas de barrel `index.ts`.
- Pas de `<dialog>.showModal()` (non supporté par jsdom) : formulaires de motif en ligne, révélés par un bouton.
- Accessibilité : `<label>` associé (via `useId`), `aria-live="polite"` sur les changements de statut, `aria-current="step"` sur l'étape courante, focus visible, navigation au clavier, bouton principal = texte `var(--bg)` sur `var(--accent)` (contraste ≥ 4.5:1).
- Animations (skill `emil-design-eng`) : `transform` / `opacity` uniquement, ≤ 250 ms, `var(--ease-out)`, `:active` scale(0.97), survol derrière `@media (hover: hover) and (pointer: fine)`, `prefers-reduced-motion` respecté.
- Vérification : `docker run --rm -v "$PWD:/app" -v /app/node_modules -w /app ndi2026-web npm run check` doit passer sans warning. Couverture ≥ 90 % par nouveau fichier.
- Une responsabilité par PR (la limite de 300 lignes hors tests est retirée depuis la PR #162). Conventional Commits `feat(lifecycle): …`, `test(lifecycle): …`.

## Review Focus

1. Pause puis reprise, plusieurs fois : l'historique garde chaque passage et le motif de pause reste lisible côté demandeur.
2. Fermeture programmée puis annulée, puis reprogrammée : un seul rappel par programmation (`reminderSentAt` remis à `null`).
3. Voyage dans le temps au-delà de l'échéance en un saut : le rappel part **avant** la fermeture dans le même tick (ordre : rappels puis fermetures).
4. `localStorage` corrompu, d'une ancienne version ou absent : retour à l'état de démonstration, sans plantage.
5. Membre sans compte actif qui tente une action d'admin (ou l'inverse) : `forbidden`, aucune mutation.

---

## Architecture

- **Serveur sans dépendance npm** : Node 22 exécute le TypeScript directement (type stripping) avec `node:http`, `node:sqlite` (`DatabaseSync`) et `node:fs`. `package.json` ne change pas. Syntaxe effaçable uniquement (pas d'`enum`, de `namespace` ni de propriété de paramètre de constructeur).
- **Persistance** : SQLite (WAL hors `:memory:`), migrations appliquées une seule fois, écritures dans une transaction.
- **Temps réel** : SSE sur `GET /api/lifecycle/stream`. Le client charge l'état (`GET /api/lifecycle/state`), puis s'abonne ; chaque changement réémet l'état complet.
- **Mode local de secours** : au démarrage, `detectApiMode` interroge `GET /api/health` (1,5 s maximum). Sans réponse valide, la même application fonctionne dans le navigateur (`LifecycleStore`, `localStorage`).
- **Identité de démo** : pas d'authentification réelle. Le client envoie `X-Demo-User: <userId>`, choisi à la connexion et gardé par onglet (`sessionStorage`).

---

## Vague A — en parallèle (dépend uniquement du contrat)

### Task A1 : machine à états (`machine.ts`)

**Files :** create `src/features/account-lifecycle/machine.ts` + `machine.test.ts`

**Interfaces :**
- Produces :
  - `createAccount(request: AccessRequest, id: string, ctx: TransitionContext): Account` : statut `submitted`, une entrée d'historique `from: null → submitted`, `createdAt = updatedAt = ctx.now`.
  - `canApply(account: Account, event: LifecycleEvent, actor: Actor): boolean`
  - `applyEvent(account: Account, event: LifecycleEvent, ctx: TransitionContext): Result<Account>`
  - `availableEvents(account: Account, actor: Actor): readonly LifecycleEventType[]` : dans l'ordre de `EVENT_LABELS`.
  - `makeLogin(fullName: string): string` : « Léa Martin-Diallo » → `lea.martin-diallo` (minuscules, sans accents, espaces → `.`).

Transitions (acteur autorisé → effet) :

| Événement | Depuis | Vers | Acteur | Effet |
|---|---|---|---|---|
| `start_review` | submitted | in_review | admin | — |
| `pause` | submitted, in_review | paused | admin | motif obligatoire (trim ≠ '') sinon `missing_reason`, stocké en `note` |
| `resume` | paused | in_review | admin | — |
| `approve` | submitted, in_review | active | admin | `login = makeLogin(request.fullName)` |
| `reject` | submitted, in_review, paused | rejected | admin | motif obligatoire |
| `schedule_closure` | active | closure_scheduled | admin, lead, ou le membre lui-même (`actor.id === account.id`) | `closeAt ≥ now + MIN_CLOSURE_DELAY_MS` sinon `closure_too_soon` ; `closure = { closeAt, retention, reminderSentAt: null }` |
| `cancel_closure` | closure_scheduled | active | idem | `closure = null` |
| `close` | closure_scheduled | closed | system, et `now ≥ closure.closeAt` | `closedAt = now`, `purgeAt = now + RETENTION_DAYS[retention] × DAY_MS` |

Ordre des contrôles : acteur non autorisé → `forbidden` ; statut source invalide (ou `close` avant l'échéance) → `invalid_transition` ; puis motif / délai. Chaque succès ajoute une `HistoryEntry` `{ id: ctx.entryId, at: now, actorId, from, to, note }` et met `updatedAt = now`.

- [ ] Tests d'abord : un test par ligne du tableau (succès), un test `forbidden` par catégorie d'acteur, `invalid_transition`, `missing_reason` (motif `'   '`), `closure_too_soon` (pile `now + MIN_CLOSURE_DELAY_MS - 1`), `close` avant échéance, pause → reprise → pause (3 entrées d'historique), `makeLogin` avec accents et tirets, `availableEvents` pour admin / membre / système.
- [ ] Implémenter, `check` vert, commit `feat(lifecycle): add account state machine`.

### Task A2 : notifications simulées (`notifications.ts`)

**Files :** create `notifications.ts` + `notifications.test.ts`

**Interfaces :**
- Consumes : `Account`, `LifecycleEvent`, `StaffMember`, `Notification`, `STATUS_LABELS`, `RETENTION_LABELS`, `EQUIPMENT_LABELS`, `formatDate`.
- Produces :
  - `notificationForSubmission(account: Account, staff: readonly StaffMember[], id: string, now: number): Notification` : `request_received`, à tous les admins.
  - `notificationForEvent(event: LifecycleEvent, after: Account, staff: readonly StaffMember[], id: string, now: number): Notification` : un message par événement. `start_review` → `review_started` (membre) ; `pause` → `request_paused` (membre, contient le motif) ; `resume` → `request_resumed` (membre) ; `reject` → `request_rejected` (membre, motif) ; `approve` → `activation_recap` (membre + tous les admins + tous les leads) ; `schedule_closure` → `closure_scheduled` (membre + admins + leads, date et durée de conservation) ; `cancel_closure` → `closure_cancelled` (mêmes) ; `close` → `account_closed` (mêmes, date de purge).
  - `reminderNotification(account: Account, staff: readonly StaffMember[], id: string, now: number): Notification` : `closure_reminder` (membre + admins + leads).
- Récapitulatif d'activation : lignes « Identifiant : `<login>` », « Accès : cockpit de mission, check-lists, télé-assistance », « Équipement attribué : … » (libellés `EQUIPMENT_LABELS`), « Prochaines étapes : compléter la prise en main (`ONBOARDING_STEP_IDS.length` étapes) ».

- [ ] Tests : destinataires exacts par type, présence du motif, contenu du récapitulatif, liste d'équipement vide → « Équipement attribué : aucun ».
- [ ] Implémenter, `check`, commit `feat(lifecycle): add simulated notifications`.

### Task A3 : échéances (`schedule.ts`)

**Files :** create `schedule.ts` + `schedule.test.ts`

**Interfaces :**
- Produces :
  - `dueReminders(accounts: readonly Account[], now: number): readonly string[]` : ids `closure_scheduled`, `reminderSentAt === null`, `now ≥ closeAt − REMINDER_BEFORE_MS`.
  - `dueClosures(accounts: readonly Account[], now: number): readonly string[]` : ids `closure_scheduled` avec `now ≥ closeAt`.
  - `markReminderSent(account: Account, now: number): Account`
  - `earliestClosureDate(now: number): string` : date ISO du premier jour autorisé (`epochToIsoDate(now + MIN_CLOSURE_DELAY_MS)`, arrondi au jour suivant si l'heure dépasse minuit UTC).
  - `closureCountdown(account: Account, now: number): string | null` : `formatCountdown(closeAt − now)`, `null` sans fermeture programmée.
- [ ] Tests : bornes exactes (−1 ms / pile), un compte déjà rappelé n'est pas renvoyé, compte non programmé ignoré, tableau vide.
- [ ] Implémenter, `check`, commit `feat(lifecycle): add closure scheduling helpers`.

### Task A4 : persistance (`store.ts` + `seed.ts`)

**Files :** create `store.ts`, `store.test.ts`, `seed.ts`, `seed.test.ts`

**Interfaces :**
- Produces :
  - `createMemoryStore(initial: LifecycleState): LifecycleStore`
  - `interface MessageChannelLike { postMessage(message: unknown): void; addEventListener(type: 'message', listener: (event: MessageEvent) => void): void; close(): void }` (exporté).
  - `createBrowserStore(options: { readonly storage: Storage; readonly channel: MessageChannelLike | null; readonly fallback: () => LifecycleState }): LifecycleStore` : lit `STORAGE_KEY` au démarrage (via `parseState`, sinon `fallback()`), écrit à chaque `setState`, diffuse `{ type: 'state-changed' }` sur le canal et relit le stockage à la réception d'un message.
  - `parseState(raw: unknown): LifecycleState | null` : validation structurelle sans `any` (gardes de type), `version === 1` exigée.
  - `seedState(now: number): LifecycleState` (dans `seed.ts`) : staff = admin « Camille Durand » (`staff-admin`) + lead « Sacha Morel » (`staff-lead`) ; comptes de démo : `demo-member` (Léa Martin, `active`, login `lea.martin`, onboarding vide), `demo-pending` (Noé Petit, `submitted`), `demo-paused` (Inès Roux, `paused`, motif « Balise GPS en rupture : commande lancée »). Historique cohérent pour chacun.
- [ ] Tests : abonnement / désabonnement, persistance et relecture, JSON corrompu → `fallback`, version 2 → `null`, message du canal → les abonnés reçoivent l'état relu, `seedState` valide pour `parseState`.
- [ ] Implémenter, `check`, commit `feat(lifecycle): add browser and memory stores`.

### Task A5 : formulaire de demande (`validation.ts` + `components/RequestForm.tsx`)

**Files :** create `validation.ts`, `validation.test.ts`, `components/RequestForm.tsx`, `components/RequestForm.module.css`, `components/RequestForm.test.tsx`

**Interfaces :**
- Produces :
  - `interface RequestDraft` : mêmes champs que `AccessRequest`, en chaînes, `equipment: readonly EquipmentId[]`, `expeditionRole: ExpeditionRole | ''`.
  - `EMPTY_DRAFT: RequestDraft`
  - `validateRequest(draft: RequestDraft, today: string): { readonly request: AccessRequest | null; readonly errors: Readonly<Partial<Record<keyof AccessRequest, string>>> }` : nom ≥ 2 caractères, e-mail `x@y.z` (regex simple, sans risque ReDoS), rôle choisi, début ≥ `today`, fin ≥ début, motivation 10 à 500 caractères.
  - `RequestForm` props : `{ readonly today: string; readonly onSubmit: (request: AccessRequest) => void; readonly onCancel: () => void }`. Formulaire en 3 étapes visibles (Identité → Mission → Équipement et motivation), « Suivant » valide l'étape courante, erreurs reliées via `aria-describedby`, focus déplacé sur le premier champ en erreur.
- [ ] Tests : chaque règle de validation, parcours complet au clavier avec `userEvent`, erreurs annoncées, `onSubmit` appelé avec la requête nettoyée (trim).
- [ ] Implémenter, `check`, commit `feat(lifecycle): add multi-step access request form`.

### Task A6 : suivi en temps réel (`tracker.ts` + `components/StatusTracker.tsx`)

**Files :** create `tracker.ts`, `tracker.test.ts`, `components/StatusTracker.tsx`, `.module.css`, `.test.tsx`

**Interfaces :**
- Produces : `trackerView(account: Account): TrackerView`. Étapes `sent` « Demande envoyée », `review` « Examen par le QG », `validated` « Validation du compte », `onboarding` « Prise en main ». Par statut :
  - submitted : sent done, review waiting, autres upcoming ;
  - in_review : idem, mais review current ;
  - paused : review paused, `reason` = note de la dernière entrée `→ paused` ;
  - rejected : review done, validated rejected, `reason` = note du refus ;
  - active ou closure_scheduled : sent, review, validated done ; onboarding current tant que toutes les étapes de `ONBOARDING_STEP_IDS` ne sont pas dans `onboardingDone`, sinon done ;
  - closed : tout done.
  - `at` = horodatage de l'entrée d'historique correspondante, sinon `null`.
- `StatusTracker` props : `{ readonly view: TrackerView; readonly history: readonly HistoryEntry[] }` : liste ordonnée (`<ol>`), `aria-current="step"`, icône + texte (jamais la couleur seule), région `aria-live="polite"` avec `statusLabel`, historique chronologique repliable (`<details>`).
- [ ] Tests : vue pour chaque statut, motif de pause, rendu accessible (rôles, `aria-current`), annonce `aria-live`.
- [ ] Implémenter, `check`, commit `feat(lifecycle): add live status tracker`.

### Task A7 : file du QG (`components/AdminQueue.tsx` + `components/AdminActions.tsx`)

**Files :** create les deux composants + `.module.css` + tests ; `queue.ts` + `queue.test.ts`

**Interfaces :**
- Produces :
  - `groupByStatus(accounts: readonly Account[]): Readonly<Record<AccountStatus, readonly Account[]>>` (`queue.ts`), tri par `updatedAt` décroissant.
  - `AdminQueue` props : `{ readonly accounts: readonly Account[]; readonly selectedId: string | null; readonly onSelect: (id: string) => void }` : sections « À traiter » (submitted, in_review), « En pause », « Comptes actifs » (active, closure_scheduled), « Archivés » (rejected, closed) ; boutons de sélection avec `aria-pressed`.
  - `AdminActions` props : `{ readonly account: Account; readonly available: readonly LifecycleEventType[]; readonly onAction: (event: LifecycleEvent) => void }` : un bouton par événement disponible hors `schedule_closure`, `cancel_closure` et `close` (gérés par `ClosurePanel`) ; `pause` et `reject` révèlent un champ motif obligatoire en ligne (Confirmer / Annuler, focus dans le champ).
- [ ] Tests : regroupement et tri, sélection au clavier, motif vide bloqué, `onAction` reçoit l'événement exact.
- [ ] Implémenter, `check`, commit `feat(lifecycle): add HQ review queue and actions`.

### Task A8 : départ maîtrisé (`components/ClosurePanel.tsx`)

**Files :** create `components/ClosurePanel.tsx`, `.module.css`, `.test.tsx`

**Interfaces :**
- Consumes : `isoDateToEpoch`, `formatDate`, `RETENTION_LABELS`, `RETENTION_DAYS`.
- Produces : `ClosurePanel` props : `{ readonly account: Account; readonly earliestDate: string; readonly countdown: string | null; readonly canManage: boolean; readonly onSchedule: (closeAt: number, retention: RetentionPolicy) => void; readonly onCancel: () => void }`.
  - `active` + `canManage` : formulaire date (`min = earliestDate`) + choix de conservation (radios, `standard` par défaut, explication RGPD) + « Programmer la fermeture ».
  - `closure_scheduled` : bandeau avec date, compte à rebours, durée de conservation, état du rappel (« Rappel envoyé le … » ou « Rappel prévu 2 jours avant ») + « Annuler la fermeture » si `canManage`.
  - `closed` : date de fermeture et date de purge.
  - autres statuts : rien (`null`).
- [ ] Tests : date avant `earliestDate` refusée, retention transmise, annulation, rendu de chaque statut.
- [ ] Implémenter, `check`, commit `feat(lifecycle): add closure scheduling panel`.

### Task A9 : activation et prise en main (`onboarding.ts` + `components/ActivationRecap.tsx` + `components/OnboardingGuide.tsx`)

**Files :** create les trois + `.module.css` + tests

**Interfaces :**
- Produces :
  - `ONBOARDING_STEPS: readonly { readonly id: OnboardingStepId; readonly title: string; readonly description: string }[]`, dans l'ordre de `ONBOARDING_STEP_IDS` : profile « Compléter mon profil », equipment-check « Vérifier mon équipement », emergency-contact « Renseigner un contact d'urgence », cockpit-tour « Découvrir le cockpit ».
  - `completeStep(account: Account, stepId: OnboardingStepId, now: number): Account` (idempotent, met `updatedAt`).
  - `onboardingProgress(account: Account): { readonly done: number; readonly total: number; readonly next: OnboardingStepId | null }`
  - `ActivationRecap` props : `{ readonly account: Account }` : identifiant, rôle, accès, équipement, prochaines étapes.
  - `OnboardingGuide` props : `{ readonly account: Account; readonly onComplete: (stepId: OnboardingStepId) => void }` : barre de progression (`role="progressbar"` + `aria-valuenow`), étapes cochables au clavier, message de fin.
- [ ] Tests : idempotence, progression, rendu, interaction clavier.
- [ ] Implémenter, `check`, commit `feat(lifecycle): add activation recap and onboarding guide`.

### Task A10 : session, boîte de réception, horloge de démo

**Files :** create `components/LoginPanel.tsx`, `components/Inbox.tsx`, `components/DemoClock.tsx` + `.module.css` + tests

**Interfaces :**
- Produces :
  - `LoginPanel` props : `{ readonly staff: readonly StaffMember[]; readonly accounts: readonly Account[]; readonly onLogin: (userId: string) => void; readonly onRequestAccess: () => void }` : comptes de test listés (staff + membres non fermés), sans mot de passe (mode démo affiché clairement), bouton « Demander un accès ».
  - `Inbox` props : `{ readonly notifications: readonly Notification[] }` (déjà filtrées et triées) : liste de messages, `<details>` par message, vide → « Aucun message ».
  - `DemoClock` props : `{ readonly now: number; readonly onAdvance: (ms: number) => void; readonly onReset: () => void }` : heure simulée, boutons « +1 heure », « +1 jour », « +3 jours », « Revenir au présent ».
- [ ] Tests : rendu et callbacks de chaque composant.
- [ ] Implémenter, `check`, commit `feat(lifecycle): add login, inbox and demo clock`.

## Vague B — backend et contrats

**État sur `main`** : livrés `server/http/{respond,router,static,sse}.ts`, `server/db/database.ts` et les modules métier (`machine`, `notifications`, `schedule`, `onboarding`, `validation`, `state-schema`). `seed.ts` est en PR #26, pas encore sur `main`. Les tâches B1 à B4 restent à faire.

Règles serveur : fonctions ≤ 40 lignes, complexité ≤ 12, profondeur ≤ 3, zéro `any`, journalisation par `console.warn` / `console.error` seulement, tests sur un vrai serveur (port 0).

### Task B1 : moteur (`engine.ts`, pur, partagé front et serveur, sans DOM)

```ts
export type EngineError = LifecycleError | 'not_found' | 'unknown_user'
export function dispatch(state, accountId, event, userId, ids: IdSource, now): EngineResult
export function completeOnboarding(state, accountId, stepId, userId, now): EngineResult
export function tick(state, ids, now): LifecycleState // rappels, puis fermetures
export function inboxFor(state, userId): readonly Notification[]
export function bootstrapState(seed, ids, now): LifecycleState
```

Aussi : `submitRequest`, `advanceClock`, `resetClock`, `currentTime`, `resolveActor`.

- `dispatch` : `unknown_user` si l'acteur n'est pas résolu, `not_found` si le compte est absent, sinon `applyEvent` puis la notification correspondante.
- `completeOnboarding` : titulaire du compte seulement (`forbidden`), statut `active` ou `closure_scheduled` (`invalid_transition`), sans notification.
- `tick` : `dueReminders` puis `dueClosures` (Review Focus 3). Renvoie la même référence si rien ne change. L'entrée n'est jamais mutée.
- `IdSource` (`{ next(): string }`) est injecté : le moteur n'appelle pas `crypto` lui-même.

### Task B2 : persistance (`server/lifecycle/repository.ts`)

- `createLifecycleRepository(db)` applique `LIFECYCLE_MIGRATIONS`, puis expose :
  - `load(): LifecycleState | null` : `null` si la base est vide ou si le contenu est invalide (`parseState`) ;
  - `save(state): void` : écriture atomique, dans une transaction.
- Tables : `lifecycle_staff(id, data)`, `lifecycle_accounts(id, status, updated_at, data)`, `lifecycle_notifications(id, account_id, at, data)`, `lifecycle_meta(key, value)` (clé `clock_offset_ms`). Requêtes préparées uniquement, aucune concaténation SQL.

### API REST (contrat, implémenté par D1 et D2)

Succès : `{ state, now }` (+ champs indiqués). Erreurs : `{ error: string }`. Identité : en-tête `X-Demo-User`.

| Méthode | Chemin | Corps | Succès | Erreurs |
|---|---|---|---|---|
| GET | `/api/lifecycle/state` | — | 200 | — |
| POST | `/api/lifecycle/requests` | `{ request }` | 201 + `accountId` | 400 `invalid_request` + `fields` |
| POST | `/api/lifecycle/accounts/:id/events` | `{ event }` | 200 | 401 `unknown_user`, 403 `forbidden`, 404 `not_found`, 409 `invalid_transition`, 400 `missing_reason` / `closure_too_soon` / `invalid_request` |
| POST | `/api/lifecycle/accounts/:id/onboarding` | `{ stepId }` | 200 | mêmes erreurs que `events` |
| POST | `/api/lifecycle/clock` | `{ advanceMs }` ou `{ reset: true }` | 200 | 401, 403 (admin seulement), 400 (ms fini, 0 < ms ≤ 30 jours) |
| GET | `/api/lifecycle/stream` | — | SSE `snapshot` (`{ state, now }`) à la connexion, puis à chaque changement | — |

### Task B4 : client HTTP (`client.ts`, front)

Non présent sur `main` (attendu sur la PR #29, `feat/lifecycle-http-client`).

```ts
export interface LifecycleClient {
  readonly load: () => Promise<LifecycleSnapshot>
  readonly subscribe: (listener: (snapshot: LifecycleSnapshot) => void) => () => void
  readonly submitRequest: (request: AccessRequest) => Promise<string> // accountId
  readonly dispatch: (userId: string, accountId: string, event: LifecycleEvent) => Promise<void>
  readonly completeOnboarding: (userId: string, accountId: string, stepId: OnboardingStepId) => Promise<void>
  readonly advanceClock: (userId: string, ms: number) => Promise<void>
  readonly resetClock: (userId: string) => Promise<void>
}
```

- `createHttpClient({ baseUrl, fetchFn, openEventSource })`. Les mutations ne renvoient rien : l'état frais arrive par `subscribe` (SSE).
- Réponse non 2xx → `ClientError(status, body.error ?? 'http_error')` ; réponse invalide → `ClientError(502, 'invalid_response')`. `parseSnapshot` s'appuie sur `parseState`.

## Vague C — intégration (lot D)

Règles communes : `AGENT_BRIEF.md` et `BACKEND_BRIEF.md`. Chaque agent ne touche que les fichiers de sa tâche. Tout nouveau fichier serveur doit rester cohérent avec `Dockerfile.prod` (fichiers copiés). En bash : `[[ ]]`, jamais `[ ]`. Les lots D11 à D14 (refactors de taille, revue Sonar) sont décrits dans `WAVE_D.md`.

### Serveur

- **D1 : `server/lifecycle/routes.ts`** : `registerLifecycleRoutes(router, service, hub)`, applique le tableau ci-dessus avec un `LifecycleService` injecté. Validation : `isAccessRequest` + `validateRequest`, `isLifecycleEvent`, `stepId ∈ ONBOARDING_STEP_IDS`, `advanceMs` fini et ≤ 30 jours. Sans `X-Demo-User` : 401.
- **D2 : `server/app.ts`** : `createApp({ distDir, registerRoutes, allowMutation? })`. Ordre : `/healthz`, `/api/health`, 429 `rate_limited` sur les `POST /api/*` refusés, routeur, 404 JSON pour `/api/*`, fichiers statiques, puis 404 texte.
- **D3 : `server/config.ts` + `server/runtime.ts`** : `readConfig(env)` (PORT 8080, HOST 0.0.0.0, DATABASE_PATH `data/ndi2026.sqlite`, DIST_DIR `dist`, TICK_INTERVAL_MS 15000 ; valeur invalide → erreur explicite) et `createIdSource()` (`crypto.randomUUID`).
- **D4 : `server/http/rate-limit.ts`** : seau à jetons `createRateLimiter({ capacity, refillPerSecond, maxKeys })` (10 000 clés par défaut, les plus anciennes évincées) et `clientKey(req)`.

### Client

- **D5 : `session.ts`** : `readSession` / `writeSession` pour la session de démo par onglet (`SESSION_KEY`). JSON invalide → `null`.
- **D6 : `api-mode.ts`** : `detectApiMode(fetchFn, baseUrl, timeoutMs = 1500)` renvoie `'http'` si `/api/health` répond `{ status: 'ok' }`, sinon `'local'`.
- **D7 : `useLifecycle.ts`** : `useLifecycle(client)` renvoie `snapshot`, `error`, `busy`, `perform`, `clearError`. `errorMessage(error)` traduit les codes d'erreur en français. Base : PR #29.

### Interface

- **D8 : `components/AppShell.tsx`** : lien d'évitement « Aller au contenu », en-tête « Cockpit d'expédition » avec zone `headerActions`, `<main id="contenu">`, pied de page. Le `<h1>` reste dans le contenu.
- **D9 : `src/features/comfort/`** : `useComfortMode` (persisté sous `ndi2026.comfort`), `ComfortToggle` (`aria-pressed`, « Mode fatigue »), `ComfortScope` (texte ≈ 118 %, cibles ≥ 44 px, animations coupées).
- **D10 : `components/RequestSubmitted.tsx`** : confirmation « Demande envoyée, <prénom> ! », identifiant de suivi en police mono, bouton « Suivre ma demande ». Focus sur le titre au montage.
