# Défi « Jour 1 → Dernier jour » (FläktGroup) : rendu

## Liens et comptes de test

Le parcours est sur la route `/acces` de NamibPulse.

| Environnement | Lien | Remarque |
|---|---|---|
| **En ligne (public)** | **https://ndi2026.picokeebs.fr/acces** | Production (VPS de l'équipe), en HTTPS |
| En local | http://localhost:5173/acces | `docker compose up` |

Le compte choisi sur `/acces` vaut pour tout l'onglet (session propre à l'onglet, `session.ts`) : la barre commune des autres écrans (`/`, `/voyage`, `/montre`, `/hq`, `/decathlon`) affiche qui est connecté. Les mêmes dossiers sont lisibles en terminal (`curl -sL https://ndi2026.picokeebs.fr/equipe`), et un dossier créé en terminal (`POST /nouveau`, validé aussitôt au nom du QG) ou une décision prise en terminal (`POST /aventurier/<n>`) passe par le même service serveur et arrive sur `/acces` sans recharger, par le flux SSE : voir [curl-moi-ca.md](curl-moi-ca.md). Les comptes sont communs : un perso créé en curl reçoit un identifiant (par exemple `ada.lovelace`), affiché par le terminal, qui sert à se connecter sur `/acces`. L'écran de connexion et la file du QG le signalent « créé depuis le terminal ».

**Vidéo de démonstration** : enregistrée, 1 min 33 s, écran partagé entre le membre et le QG. Elle est téléversée dans le formulaire de rendu et n'est pas versionnée dans le dépôt. Son déroulé suit le [scénario de vidéo](#scénario-de-vidéo-2-minutes-maximum) ci-dessous.

La connexion se fait sans mot de passe : on choisit son identité sur l'écran « Connexion ». Aucun secret n'est impliqué.

Depuis la vague J, `/acces` est fait de panneaux à plat. Les comptes de démo forment une liste à filets, le tableau de bord du QG tient en un seul relevé, et les animations durent moins de 300 ms.

| Rôle | Compte | Identifiant | État de départ |
|---|---|---|---|
| Administrateur | Camille Durand (QG : administration) | `staff-admin` | Valide, met en pause, refuse |
| Utilisateur | Léa Martin | `lea.martin` (`demo-member`) | Compte actif |
| Chef de mission | Sacha Morel | `staff-lead` | Destinataire des notifications |
| Demande en attente | Noé Petit | `demo-pending` | Envoyée, il y a 2 h |
| Demande en pause | Inès Roux | `demo-paused` | Motif : « Balise GPS en rupture : commande lancée » |

Source : `src/features/account-lifecycle/seed.ts`. Un nouveau demandeur se crée aussi avec « Demander un accès ».

## Choix de conception

Nous avons ancré le défi dans le sujet national : le compte est celui d'un membre d'expédition, et le QG est le rôle qui valide. Une demande
d'accès se déroule en trois étapes. Si un équipement n'est pas disponible, le QG met la demande en pause en indiquant un motif. Le demandeur le
lit, et la reprise ne perd rien de l'historique. Le cycle de vie est une machine à états pure (`machine.ts`) : horloge et identifiants sont
injectés, il n'y a ni DOM ni aléa, et chaque transition est testée, y compris les droits par rôle. Le suivi est en temps réel : le serveur
diffuse un instantané à chaque changement par Server-Sent Events, donc le membre voit la décision du QG sans recharger la page. Côté RGPD, la
fermeture se programme au moins 3 jours à l'avance, avec une durée de conservation au choix (30 jours ou 1 an). Un rappel part 2 jours avant
l'échéance, puis la fermeture et la purge sont datées (`purgeAt`) ; une horloge de démonstration permet de montrer tout cela en direct. Le
parcours est accessible : tout se fait au clavier, avec un focus géré après chaque action, des libellés associés, des annonces `aria-live` pour
les changements de statut et `aria-current="step"` sur l'étape courante. La pause et le refus se distinguent par le texte et un symbole, pas
par la seule couleur. Les contrastes sont d'au moins 4,5:1 et les animations respectent `prefers-reduced-motion`. Un mode fatigue réduit le bruit. Le backend n'a aucune dépendance npm : Node 22 natif
(`node:http`, TypeScript exécuté directement) et SQLite intégré (`node:sqlite`), avec des requêtes préparées et des migrations versionnées.
Le tout tient dans une image Docker minimale et reste simple à auditer.

## Parcours couvert

| Élément attendu | Réalisation | Fichiers |
|---|---|---|
| Arrivée en plusieurs étapes | Formulaire de demande en 3 étapes avec validation | `validation.ts`, `components/RequestForm.tsx`, `components/RequestSteps.tsx` |
| Validation par un autre rôle : accepté, refusé, en attente | Transitions réservées au QG, motif obligatoire pour pause et refus | `machine.ts`, `components/AdminQueue.tsx`, `components/AdminActions.tsx`, `components/ReasonForm.tsx`, `queue.ts` |
| Mise en pause possible | Événements `pause` / `resume`, historique conservé à chaque passage | `machine.ts`, `labels.ts` |
| Statuts lisibles sans la couleur | Chaque étape de la frise porte un symbole et un texte : « en attente de prise en charge », « en pause, reprise possible », « refusée, décision définitive » | `tracker.ts`, `components/StatusTracker.tsx` |
| Suivi en temps réel côté demandeur | Frise de statut, motif de pause visible, diffusion SSE | `tracker.ts`, `components/StatusTracker.tsx`, `server/http/sse.ts` |
| Récapitulatif à l'activation | Notification (identifiant, accès, prochaines étapes) et panneau de récapitulatif | `notifications.ts`, `components/ActivationRecap.tsx`, `components/Inbox.tsx`, `machine.ts` (`makeLogin`) |
| Prise en main guidée | 4 étapes (profil, matériel, contact d'urgence, tour du cockpit) | `onboarding.ts`, `components/OnboardingGuide.tsx`, `config.ts` |
| Fermeture programmée avec échéance | Délai minimal de 3 jours, compte à rebours | `schedule.ts`, `components/ClosurePanel.tsx`, `config.ts` |
| Durée de conservation standard / longue | 30 jours / 365 jours, date de purge calculée | `config.ts` (`RETENTION_DAYS`), `machine.ts` |
| Rappel avant fermeture définitive | Rappel 2 jours avant, un seul par programmation, avant la fermeture dans le même tick | `schedule.ts`, `notifications.ts` (`reminderNotification`) |
| Voyage dans le temps (démo) | Horloge de démonstration réservée à l'admin | `components/DemoClock.tsx`, `engine.ts` (`advanceClock`) |
| Remise à zéro de la démo | Bouton « Réinitialiser la démo », réservé à l'admin, avec confirmation en deux temps | `components/DemoReset.tsx`, `components/HqSpace.tsx` |
| Accessibilité : clavier, lecteur d'écran, contrastes | Libellés `useId`, `aria-live`, focus déplacé après action, `srOnly`, focus visible | `components/*.tsx`, `shared.module.css` |
| Persistance et API | SQLite, routes REST, flux SSE, en-tête `X-Demo-User` | `server/db/database.ts`, `server/lifecycle/repository.ts`, `server/http/router.ts` |

Correspondance entre les issues de l'énoncé et les libellés exacts de l'application (`labels.ts`, `tracker.ts`) :

| Issue de l'énoncé | Statut dans l'application | Libellé du statut | Texte de l'étape « Examen par le QG » ou « Validation du compte » |
|---|---|---|---|
| En attente | `submitted` | « En attente de prise en charge » | « Examen par le QG : en attente de prise en charge » |
| (examen commencé) | `in_review` | « En cours d'examen » | « Examen par le QG : en cours » |
| Pause | `paused` | « En pause » | « Examen par le QG : en pause, reprise possible » |
| Accepté | `active` | « Compte actif » | « Validation du compte : terminé » |
| Refusé | `rejected` | « Refusée » | « Validation du compte : refusée, décision définitive » |

La pause (symbole pause, couleur ambre) et le refus (symbole d'interdiction, couleur rouge) ne reposent pas sur la couleur seule : le texte de l'étape les distingue. Le motif saisi par le QG s'affiche sous le statut dans les deux cas (`reasonFor` dans `tracker.ts`).

## Les personnes concernées

Chez FläktGroup, trois acteurs interviennent : RH, IT et manager. Nous les transposons dans le sujet national : le membre d'expédition (le nouvel arrivant), le QG (administration) et le chef de mission. L'IT et le manager sont relancés avant la fermeture. Ici, le QG et le chef de mission le sont.

| FläktGroup | Application | Compte de test |
|---|---|---|
| RH / nouvel arrivant | Membre d'expédition | Léa Martin |
| IT | QG : administration | Camille Durand |
| Manager | Chef ou cheffe de mission | Sacha Morel |

Dans `notifications.ts`, la fonction `everyone` désigne le membre, tous les admins et tous les chefs de mission. Elle sert quatre notifications.

| Notification | Destinataires |
|---|---|
| Récapitulatif d'activation (identifiant, accès, prochaines étapes) | Membre, QG et chef de mission |
| Fermeture programmée | Membre, QG et chef de mission |
| Rappel avant fermeture définitive (2 jours avant) | Membre, QG et chef de mission |
| Compte fermé, avec la date de suppression des données | Membre, QG et chef de mission |

Le QG reçoit ces messages pour tous les comptes. Leur sujet nomme donc le compte : « Récapitulatif d'activation : Léa Martin », « Fermeture programmée : Léa Martin », « Fermeture annulée : Léa Martin », « Compte fermé : Léa Martin » et « Rappel : fermeture de Léa Martin le … » (`notifications.ts`, `toEveryone` et `reminderNotification`). Les messages adressés au membre seul gardent un sujet sans nom.

Les autres messages ne concernent pas tout le monde. La nouvelle demande part aux admins seulement. L'accusé de réception, l'examen, la pause, la reprise et le refus partent au membre seul. L'annulation de fermeture part, elle, aux trois.

Le chef de mission peut programmer ou annuler une fermeture, comme le QG (`machine.ts`). Seul le QG valide, met en pause ou refuse.

## Fiabilité et confort : les ajouts récents

Chaque point est vérifié dans le code.

| Ajout | Ce que fait l'application | Où |
|---|---|---|
| Accusé de réception | Dès l'envoi, le demandeur reçoit « Demande bien reçue » dans sa boîte, avec la prochaine étape | `notifications.ts` (`notificationForAcknowledgement`), `engine.ts` |
| Identifiants uniques | Deux homonymes obtiennent `lea.martin`, `lea.martin2`, `lea.martin3`. Le récapitulatif affiche l'identifiant final. L'écran de connexion et la file du QG affichent cet identifiant (ou l'e-mail avant activation) à côté du nom, pour distinguer deux homonymes | `machine.ts` (`uniqueLogin`), `engine.ts`, `components/LoginPanel.tsx`, `components/AdminQueue.tsx` |
| Garde contre la double soumission | Une action à la fois, protégée par une `ref` hors rendu : un double-clic n'envoie qu'une requête. Les boutons sont aussi désactivés pendant l'envoi | `components/AccountLifecycle.tsx` (`run`), `useLifecycle.ts` |
| Focus après changement de compte | Après connexion, changement de compte, demande d'accès ou annulation, le focus passe au titre de l'écran suivant. Les mises à jour venues d'un autre onglet ne le déplacent pas | `components/AccountLifecycle.tsx` (`useScreenTitleFocus`) |
| Panneau « Départ maîtrisé » accessible | Une date refusée reçoit le focus, avec `aria-invalid` et un message relié au champ. Le formulaire est nommé par son titre. Le groupe des boutons radio de conservation est relié à l'aide « Vos données seront supprimées… » | `components/ClosurePanel.tsx` |
| Alerte réseau effacée | Après un échec `network_error`, l'alerte « Connexion au serveur impossible » disparaît dès que le prochain instantané arrive. Les refus métier et les erreurs inattendues restent affichés | `useLifecycle.ts` |
| Thème clair Namib | Toute la page `/acces` est sous les jetons du thème clair (`tokens.css`) | `components/AccessPage.module.css`, `src/styles/tokens.css` |
| Mode fatigue | Bouton dans l'en-tête : texte agrandi, cibles de 44 px, texte secondaire en pleine couleur, animations coupées. La préférence est conservée dans le navigateur | `src/features/comfort/`, `AccessPage.tsx` |
| Repli local | Si `/api/health` ne répond pas sain, l'application passe en démonstration locale (`localStorage`, synchronisée entre onglets) avec les mêmes règles et les mêmes messages | `api-mode.ts`, `create-client.ts`, `client-local.ts` |
| Base corrompue refusée | Au démarrage, une base illisible ou non conforme lève `CorruptStateError` : le serveur ne démarre pas, rien n'est réamorcé ni modifié | `server/lifecycle/repository.ts`, `service.ts` |

Contrastes du thème Namib, calculés avec la formule WCAG 2.x à partir des jetons de `tokens.css` et de `AccessPage.module.css` :

| Texte | Fond | Rapport | Seuil AA (4,5:1) |
|---|---|---|---|
| Texte principal `#161C24` | Cartes `#FFFFFF` | 17,13:1 | Atteint |
| Texte principal `#161C24` | Page `#F7F8FA` | 16,12:1 | Atteint |
| Texte secondaire `#4A5568` | Cartes `#FFFFFF` | 7,53:1 | Atteint |
| Texte secondaire `#4A5568` | Page `#F7F8FA` | 7,08:1 | Atteint |
| Texte secondaire `#4A5568` | Survol `#EBF0F5` | 6,56:1 | Atteint |
| Accent `#1C5400` | Cartes `#FFFFFF` | 9,06:1 | Atteint |
| Danger `#B91C1C` (refus) | Cartes `#FFFFFF` | 6,47:1 | Atteint |
| Danger `#B91C1C` (refus) | Page `#F7F8FA` | 6,09:1 | Atteint |
| Avertissement ambre `#B45309` (pause) | Cartes `#FFFFFF` | 5,02:1 | Atteint |
| Avertissement ambre `#B45309` (pause) | Page `#F7F8FA` | 4,73:1 | Atteint |

Le rouge sert au texte et au symbole de l'étape refusée, l'ambre à ceux de l'étape en pause (`--danger` et `--warning` dans `AccessPage.module.css`, `StatusTracker.module.css`). Ces rapports sont calculés, pas testés automatiquement : aucun test du dépôt ne les mesure.

## Scénario de vidéo (2 minutes maximum)

Deux onglets côte à côte sur `/acces` : le demandeur à gauche (nouvelle demande), le QG à droite (Camille Durand). Chaque séquence dure de 10 à 20 secondes. Le total est de 2 minutes.

| Minutage | Onglet | Action | Message à faire passer |
|---|---|---|---|
| 00:00 - 00:10 | les deux | Ouvrir `/acces`. Droite : connexion en Camille Durand. Gauche : « Demander un accès » | Pas de mot de passe en démo, deux rôles distincts |
| 00:10 - 00:30 | demandeur | Remplir les 3 étapes (rôle, dates de mission, équipement), envoyer. Le message « Demande bien reçue » apparaît | Validation étape par étape, erreurs lisibles, accusé de réception |
| 00:30 - 00:42 | QG puis demandeur | La demande apparaît dans la file sans recharger. Clic sur « Prendre en charge » | Temps réel : le statut passe de « En attente de prise en charge » à « En cours d'examen » côté demandeur, sans recharger |
| 00:42 - 00:57 | QG puis demandeur | « Mettre en pause » avec le motif « Matériel indisponible ». Lecture du motif côté demandeur | Mise en pause (« en pause, reprise possible »), motif obligatoire |
| 00:57 - 01:12 | QG puis demandeur | « Reprendre », puis « Valider ». Le récapitulatif d'activation s'affiche (identifiant, accès, prochaines étapes) | Récapitulatif envoyé au membre, au QG et au chef de mission |
| 01:12 - 01:24 | demandeur | Prise en main guidée au clavier, puis activation du mode fatigue dans l'en-tête | Focus géré, annonces lecteur d'écran, confort visuel |
| 01:24 - 01:36 | demandeur | Programmer la fermeture à J+4, conservation « 1 an » | RGPD : échéance et durée de conservation au choix |
| 01:36 - 01:48 | QG | Horloge de démonstration « +3 jours » : le rappel de fermeture arrive dans la boîte | Rappel avant la fermeture définitive, envoyé aux trois acteurs |
| 01:48 - 02:00 | QG puis demandeur | Horloge « +1 jour » (à répéter si la date n'est pas atteinte) : compte fermé, date de purge affichée | Fermeture effective, purge datée à 365 jours, tout est tracé |

Les boutons de l'horloge sont « +1 heure », « +1 jour » et « +3 jours » (`DemoClock.tsx`).

**Avant d'enregistrer**, se connecter en admin (Camille Durand) et cliquer sur « Réinitialiser la démo », dans le panneau « Horloge de démonstration », puis sur « Confirmer la réinitialisation ». Les comptes créés pendant les répétitions (homonymes, comptes fermés) disparaissent. Les données de démonstration reviennent, l'horloge repart du présent, et tous les onglets ouverts se mettent à jour. « Revenir au présent » ne remet que l'horloge à zéro.

## Preuves de qualité

| Preuve | Contenu | Lien |
|---|---|---|
| Tests unitaires | Un fichier `*.test.ts` par module : machine à états, moteur, notifications, planification, validation, seed, stores et clients | `src/features/account-lifecycle/` |
| Tests de composants | Un test par composant, dont l'accessibilité du focus et la garde contre la double soumission | `src/features/account-lifecycle/components/` |
| Tests du serveur | Dépôt SQLite, routes REST, service, y compris le refus d'une base corrompue | `server/lifecycle/repository.test.ts`, `routes.test.ts`, `service.test.ts` |
| Test d'intégration par HTTP | Parcours complet sur le vrai serveur : demande, prise en charge, pause et reprise, activation, fermeture programmée, rappel, fermeture, puis réinitialisation de la démo par l'admin | `server/lifecycle/flow.test.ts` |
| Parcours complets par l'interface | Trois scénarios sur `/acces` (jsdom, deux onglets) : demande en 3 étapes, pause avec motif, reprise, validation, prise en main ; refus avec motif lu à la reconnexion ; fermeture programmée avec rappel et fermeture en direct, puis annulation. Ils sont stabilisés pour une machine chargée : saisie par collage (`pasteInto`), `userEvent.setup({ delay: null })` et délai local de 15 s sur les parcours les plus longs | `journey.test.tsx`, `journey-closure.test.tsx`, `src/test/journey-steps.ts` |
| Journal des déploiements | La page `/log`, réservée à l'administration du QG, liste chaque merge sur `main`, avec son type, sa PR et la mention « En ligne » pour la révision déployée. La CI exporte l'historique dans `public/changelog.json` à chaque déploiement | `src/features/changelog/`, `.github/workflows/deploy.yml` |
| Couverture | 100 % des instructions (1233/1233), branches (569/569), fonctions (475/475) et lignes (1099/1099) sur `src/features/account-lifecycle/` et `server/lifecycle/` | Commandes ci-dessous |

Mesures faites dans Docker, sur cette branche d'`origin/main` (commit `3da3272`), avec Vitest et le fournisseur v8 :

```
docker run --rm -v "$PWD":/app -v /app/node_modules -w /app ndi2026-web \
  npx vitest run src/features/account-lifecycle server/lifecycle
```

Résultat : 46 fichiers de test et 736 tests réussis sur le module (client et serveur).

```
docker run --rm -v "$PWD":/app -v /app/node_modules -w /app ndi2026-web \
  npx vitest run --coverage \
  --coverage.include='src/features/account-lifecycle/**' \
  --coverage.include='server/lifecycle/**'
```

Cette seconde commande lance toute la suite du dépôt (113 fichiers, 1097 tests réussis) et mesure la couverture du module : 100 % sur chaque fichier de code (`.ts` et `.tsx`). Les feuilles de style et `types.ts` n'ont pas de code exécutable.

Le contrôle complet du dépôt est `npm run check` : lint, typecheck, tests avec couverture et build. Dernière exécution le 4/12 vers 05 h 35, dans Docker, sur `main` (`f58f2bf`) plus la documentation des rendus : 0 avertissement Oxlint, 206 fichiers de test et 2 317 tests réussis, build réussi.
