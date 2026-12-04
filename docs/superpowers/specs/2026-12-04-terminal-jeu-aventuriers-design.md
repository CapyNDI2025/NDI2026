# Version terminal : routes harmonisées, scènes 3D et jeu par aventurier

Date : 04/12/2026 · Branche de départ : `feat/terminal-qrx16` (pas encore poussée ni fusionnée)

## Intention

La version curl de Namib Flow (`server/terminal/`) plaît et fonctionne. On la pousse jusqu'à en faire la meilleure version de
l'application, et la version navigateur n'est plus une contrainte. Trois chantiers :

1. **Des routes propres et cohérentes.** Aujourd'hui, une personne s'affiche sur `/dossier/<n>`, mais le cockpit de Léa est à part sur
   `/mission`, avec un état figé au jour 47 qui ne lit aucune donnée réelle. Chaque aventurier doit être joignable de la même façon.
2. **La 3D partout.** La route `/qrx16`, dédiée à une seule animation de robot qui tourne, disparaît. Chaque écran reçoit sa propre petite
   scène ASCII en 3D, originale et animée.
3. **Un vrai jeu jouable au curl.** On crée son perso et on joue **tout de suite** : chacun déroule sa journée (les 6 étapes Namib Flow),
   part en sortie ou en raid avec des imprévus, puis passe au jour suivant. **Chaque aventurier a son propre jour.** Le QG est conservé :
   il suit les expéditions et peut intervenir. Il n'y a plus de partie de démo commune. La page d'accueil explique le jeu.

L'utilisateur a demandé à Claude de trancher et d'inventer tout ce qui manque. Les choix marqués *(choix de Claude)* sont les siens.

Public : le jury de la Nuit de l'Info, qui copie-colle des commandes curl dans un terminal de 80 colonnes.

## Objectifs

- Un seul schéma d'adresse par aventurier : `/aventurier/<n>` et ses sous-pages.
- Chaque écran a sa scène 3D originale, animée en GET, fixe sinon.
- Une partie complète, de la création du perso à la fin de mission, jouable uniquement avec `curl -sL` et `curl -sL -d "..."`.
- Des parties persistées dans une base **petite**, car elle est hébergée (volume Docker `ndi2026-data` en prod, aquarius en test).
- Le niveau de qualité du dépôt reste le même (AGENTS.md) : logique pure séparée, typage strict, tests colocalisés à 90 % ou plus, aucun
  `any`, aucune désactivation de règle de lint.

## Non-objectifs

- Aucune modification de la version navigateur (`src/features/namib-flow/components`, `useNamibMission`) ni du cycle de vie des comptes
  (`src/features/account-lifecycle`). On **réutilise** leur logique pure sans la casser.
- Pas de mots de passe : comme pour les décisions du QG aujourd'hui, quiconque connaît la commande agit pour un aventurier.
- Pas de multijoueur synchrone ni de jour commun.
- Plus de démo dans le terminal : ni cockpit figé de Léa, ni partie commune, ni horloge de démonstration.

## Anti-objectifs (ce qui serait un échec même si « ça marche »)

- Un écran qui dépasse 80 colonnes ou une animation qui retarde le jury : l'animation dure au plus environ 1,5 s par écran.
- Une base qui grossit sans limite à cause de parties créées en boucle.
- Un hasard non reproductible : la même partie rejouée avec les mêmes commandes donne les mêmes imprévus.
- Des scènes « vues ailleurs » : les modèles 3D sont créés pour ce projet.

## Contraintes

- Node 22 natif, aucune dépendance npm côté serveur, SQLite intégré (`node:sqlite`) avec migrations versionnées (`server/db/database.ts`).
- Tout s'exécute dans Docker (`docker compose exec -T web npm run check`).
- AGENTS.md : lots découpés par responsabilité (sans limite de lignes depuis la PR #162), Conventional Commits, Quality Gate Sonar vert.
- Les écritures du terminal partagent la limite de débit des mutations (`allowMutation` dans `server/app.ts`). Sur `origin/main`, cette
  limite ne couvre plus que l'API : au moment de rebaser, il faut la garder sur les POST du terminal.
- Le jury coupe une requête au bout de 10 s.

## Approches envisagées

**Où vit la partie** : A. SQLite côté serveur, une partie par aventurier, logique `namib-flow` réutilisée (**retenue par
l'utilisateur**). B. Partie dans un jeton renvoyé au joueur : écartée (commandes illisibles, invisible du QG). C. Mémoire vive : écartée
(perdue à chaque redémarrage).

**Lien avec le QG** : A. Terminal purement jeu, avec une table de persos à part et sans QG : écartée. B. **On garde le QG** (**retenue par
l'utilisateur**) : créer un perso dépose un dossier dans le cycle de vie, validé aussitôt par le QG, visible sur le site comme membre
actif, et les dossiers restent consultables.

**Scènes 3D** : A. Petit moteur 3D en TypeScript pur, modèles en code, images calculées au démarrage (**retenue**). B. Images
pré-calculées hors ligne comme `art/qrx16.gz` : écartée (outil externe, origine perdue).

**Rythme** : chacun son jour (choix de l'utilisateur) plutôt qu'un jour commun.

## Conception

### 1. Routes

| Méthode et chemin | Écran |
|---|---|
| `GET /` | Accueil : présentation, **« Comment jouer »**, résumé en direct, commande pour créer son perso |
| `POST /nouveau` | Crée un perso (`nom=`, `role=exploration\|medecine\|logistique\|science`, `jours=` de 3 à 30, 7 par défaut) et répond avec son cockpit du jour 1 |
| `GET /equipe` | Registre : un aventurier par ligne, avec son statut QG **et** sa progression (jour, étape, score) |
| `GET /aventurier/<n>` | Fiche : dossier (frise, historique), bilan de jeu, décisions du QG possibles |
| `POST /aventurier/<n>` | Décision du QG sur le dossier (`action=examiner\|valider\|pause\|reprendre\|refuser`, `motif=`) |
| `GET /aventurier/<n>/journee` | Cockpit du jour de cet aventurier : étape en cours, état, commandes possibles |
| `POST /aventurier/<n>/journee` | Une action de jeu (`action=...`, voir §3) |
| `GET /qg` | Salle du QG : expéditions en cours, imprévus actifs, classement *(choix de Claude)* |
| `POST /qg` | Intervention du QG sur une partie (`action=ravitailler\|helico&aventurier=<n>`) *(choix de Claude)* |

- `/mission`, `/dossier/<n>`, `/qrx16` et `/postuler` sont **supprimées** et renvoient le 404 habituel, qui liste les commandes. La
  branche n'a jamais été publiée, donc personne ne dépend de ces adresses. `/nouveau` remplace `/postuler`.
- `<n>` reste le numéro d'arrivée (`numberedAccounts`).
- Paramètre `?fixe` sur toute route GET : pas d'animation (pour `curl ... > fichier` ou un terminal lent).

### 2. Création du perso et place du QG

- `POST /nouveau` passe par le **même service que le site**. Il appelle `submit` (avec une demande construite comme `requestFromForm`
  aujourd'hui, mission de `jours=` jours qui commence aujourd'hui), puis enchaîne au nom de l'administration les décisions
  `start_review` et `approve`. Le compte est donc **actif** tout de suite, il apparaît en direct sur `/acces` (SSE), et l'historique du
  dossier montre « validé par le QG ». En cas d'échec d'une étape, la réponse le dit et n'enregistre aucune partie.
- La partie est enregistrée dans la même réponse, au jour 1, puis le cockpit s'affiche.
- Les comptes déjà présents (dont ceux du site, Léa comprise) peuvent jouer s'ils sont actifs : leur première action sur `/journee` crée
  leur partie au jour 1. Léa n'a plus aucun statut particulier.
- Un dossier non actif (soumis, en examen, en pause) affiche sur `/journee` qu'il attend le QG, avec la commande de décision adaptée. Un
  dossier refusé ou fermé ne joue pas.
- **Salle du QG** (`/qg`) : tableau des parties (aventurier, jour/total, étape, imprévu en cours, score) et classement. Interventions,
  **une de chaque par aventurier et par jour** :
  - `ravitailler` : largage qui remet les batteries des appareils à 100 % et coche l'eau et les vivres du paquetage ;
  - `helico` : évacuation par hélicoptère pendant un imprévu, qui sauve l'aventurier sans erreur comptée, mais termine la sortie sans
    gain.
  Chaque intervention s'inscrit dans le journal de la partie.

### 3. Scènes 3D

**Moteur** (`server/terminal/3d/`, pur et testé) :

- Maillages en triangles construits à partir de primitives (boîte, cylindre, cône, sphère à facettes, prisme et extrusion d'un profil),
  avec un **matériau** par maillage qui donne sa teinte (`Tone` de `ansi.ts`).
- Rotation autour de l'axe vertical, légère inclinaison fixe, projection en perspective, rastérisation avec z-buffer sur une grille de
  caractères, ombrage de Lambert sur la rampe ` .:-=+*#%@`. Les cellules étant environ deux fois plus hautes que larges, on corrige
  l'échelle verticale.
- Une scène = des maillages plus une caméra. `frames(scene, count)` renvoie les images. **Toutes les images sont calculées une fois au
  démarrage** puis mises en cache.
- Taille : **au plus 36 colonnes × 12 lignes**.

**Mise en page** : sous le bandeau, la scène s'affiche **à droite** d'un encart de texte de 40 colonnes (titre, chiffres clés), puis le
reste de l'écran suit en dessous.

**Animation** : en GET sans `?fixe`, 12 images à 125 ms (≈ 1,5 s), redessinées sur place (remontée du curseur, effacement de ligne),
puis la suite de l'écran. Le flux s'arrête si curl raccroche. En HEAD, en POST et avec `?fixe`, seule la dernière image est affichée.
`playAnimation` est généralisée (« en-tête, images, suite »). `loadFrames`, `art/qrx16.gz` et `qrx16.ts` disparaissent.

**Scènes originales** (au moins) :

| Écran ou situation | Scène |
|---|---|
| Accueil | QrX16 debout sur une dune |
| Registre | Camp de base : tentes et mât radio |
| Fiche aventurier | Casque d'explorateur |
| Salle du QG | Antenne parabolique |
| Bilan santé | Gourde |
| Maintenance camp | Panneau solaire et éolienne |
| Choix de sortie et paquetage | Sac à dos d'expédition |
| GO/NO-GO | Balise |
| Raid | Rover |
| Imprévu serpent / tempête / coup de chaleur | Serpent / nuage d'orage / soleil |
| Fin de journée | Tente sous un croissant de lune |
| Fin de mission | Hélicoptère |
| 404 et messages | Antenne radio |

### 4. Le jeu

**Graine.** Chaque partie a une graine dérivée de l'identifiant du compte (hachage stable), **enregistrée dans la partie**. Le contenu
d'un jour (météo, anomalies du camp, batteries, imprévus et découvertes du raid) est une **fonction pure de (graine, numéro du jour)**. On
n'utilise jamais `Math.random`. La reproductibilité porte sur le **déroulé du jeu** et non sur les identifiants et horodatages des
événements (`createEventId` et l'horloge) : les tests comparent l'état en ignorant ces deux champs. Le temps réel n'entre jamais dans les
règles du jeu.

**État initial.** Il est dérivé de `createInitialMissionState`, mais le terminal réécrit le jour et l'événement d'ouverture, puisque cette
fonction code en dur « jour 47/121 ». Le terminal tient sa **propre phase de journée** (étapes, sortie, journée terminée, mission
terminée) dans l'état de partie, car `postponeExpedition` renvoie le site au bilan santé et `continueToNextCard` efface
`expeditionPostponed`.

**La journée** suit les 6 étapes de `CARD_ORDER`. Actions (`action=` et valeurs en français, converties vers les types existants) :

| Étape | Actions | Logique réutilisée |
|---|---|---|
| Bilan santé | `action=sante&fatigue=frais\|fatigue\|epuise&hydratation=bonne\|moyenne\|faible`, puis `action=valider` | `applyHealthUpdate`, `validateCurrentCard` |
| Maintenance camp | `action=reparer&systeme=<id>` pour chaque anomalie, puis `action=valider` | `resolveCampSystem` |
| Choix de sortie | `action=sortie&profil=reco\|raid`, puis `action=valider` | `selectExpeditionProfile` |
| Paquetage | `action=cocher&objet=eau\|vivres\|connectique\|secours\|tout`, `action=recharger&appareil=smartphone\|radio\|qrx16`, puis `action=valider` | `togglePhysicalItem`, `restoreConnectedDevice` |
| GO/NO-GO | `action=valider` (GO) ou `action=reporter` (NO-GO, journée au camp) | `evaluateGoNoGo`, `postponeExpedition` |
| Sortie | `action=avancer` jusqu'à 100 %, en réagissant aux imprévus | `advanceRaidStep` |
| Fin de journée | `action=dormir` : passage au jour suivant | nouveau |
| Toujours | `action=recommencer` : la partie repart au jour 1 (bilan remis à zéro) | nouveau |

`valider` passe aussi à l'étape suivante : le terminal regroupe `validateCurrentCard` et `continueToNextCard`. Une validation bloquée
renvoie le motif (`blocker`) et la commande qui débloque. Le bilan santé est rempli par le joueur, mais il est **contraint par l'état
réel** : on ne peut pas se déclarer « frais » au lendemain d'un raid épuisant. La fatigue et l'hydratation déclarables découlent de la
veille *(choix de Claude)*.

**Imprévus.** Au départ de la sortie, le jour prévoit ses imprévus, déclenchés à des paliers de progression tirés de la graine : au plus 1
en reconnaissance, de 1 à 3 en raid de 4 jours. Types : serpent, tempête, coup de chaleur (`injectAlert`), batterie critique
(`injectCriticalBattery`), homme mort (`startDeadManSwitch`). Tant qu'un imprévu est actif, `avancer` est refusé et l'écran propose les
réponses :

- alerte : `action=acquitter` (`acknowledgeAlert`) ;
- homme mort : `action=vivant` (`confirmExplorerAlive`), sans compte à rebours réel (`tickDeadManSwitch` n'est pas utilisé) ;
- batterie critique : `action=recharger&appareil=<id>`, autorisée pendant la sortie, au prix d'un palier de progression ;
- dans tous les cas : `action=evacuer&vers=camp|heliport` (`triggerEvacuation`), qui termine la sortie.

**Imprévu mal géré** : toute autre action est refusée mais **comptée comme une erreur**. À la deuxième erreur sur le même imprévu, QrX16
évacue lui-même (SOS pour l'homme mort) : la sortie est perdue et l'aventurier se réveille épuisé. Une alerte levée hors sortie (coup de
chaleur au bilan santé) s'acquitte avec `acquitter`, quelle que soit l'étape.

**Découvertes** *(choix de Claude)*. Une sortie menée à 100 % rapporte une découverte tirée de la graine (fossile, météorite, oasis,
gravure rupestre, nid de vautours…), avec des points : une reconnaissance rapporte peu, un raid beaucoup.

**Rôles** *(choix de Claude)*. Chaque rôle a un atout simple, affiché sur la fiche :

| Rôle | Atout |
|---|---|
| Exploration | +1 palier à chaque `avancer` en raid (le raid finit plus vite) |
| Médecine | se réveille toujours au moins « fatigué » plutôt qu'« épuisé », et la première erreur sur un coup de chaleur n'est pas comptée |
| Logistique | `cocher&objet=tout` gratuit et batteries qui baissent moitié moins la nuit |
| Science | points des découvertes doublés |

**Score et fin.** Le score additionne les points des découvertes, un bonus par imprévu bien géré et un bonus par jour vécu, et retire des
points par évacuation subie. `dormir` n'est possible qu'une fois la sortie terminée, reportée ou évacuée. Il génère le jour suivant à
partir de la graine et reporte l'état de la veille : fatigue selon la sortie, batteries entamées, anomalies du camp nouvelles. Un raid de
4 jours fait avancer le compteur de 4 jours au réveil, une reconnaissance d'un seul. Une fois le dernier jour de mission atteint, l'écran
« Mission accomplie » affiche le bilan (jours, sorties réussies, découvertes, imprévus gérés, évacuations, score, rang) et ne propose plus
que `recommencer`. Rangs *(choix de Claude)* : Bleu du désert, Éclaireur, Pisteur, Maître des dunes.

**Écran `/journee`** : bandeau avec le nom et le jour J/total, encart et scène de l'étape (ou de l'imprévu), consigne de QrX16
(`getMascotGuidance`), état utile pour l'étape (météo, camp, paquetage, progression de la sortie), puis **les seules commandes possibles
maintenant**, prêtes à copier (`menuLines`), et enfin les 5 derniers événements.

**Accueil, « Comment jouer »** : 5 à 6 lignes qui expliquent la boucle (créer son perso, la journée en 6 étapes, la sortie avec ses
imprévus et ses découvertes, dormir, jusqu'à la fin de mission ; le QG veille et peut ravitailler), suivies de la commande `/nouveau`
prête à copier et des commandes pour voir le registre et la salle du QG.

### 5. Base de données (petite, hébergée)

Migration n°2 dans la même base que le cycle de vie :

```sql
CREATE TABLE expedition_runs (
  account_id TEXT PRIMARY KEY,
  day INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  data TEXT NOT NULL            -- JSON de l'état de partie
);
```

- Une ligne par partie, visée **moins de 4 Ko**. On ne stocke que le minimal (graine, jour, phase, état de la journée, bilan) et les
  **8 derniers** événements seulement.
- **Pas de clé étrangère** : `lifecycle_accounts` est réécrite en entier à chaque sauvegarde, une suppression en cascade effacerait les
  parties. Le nettoyage est explicite : au démarrage et au tick du service, on supprime les parties dont le compte est fermé ou absent.
- Plafond : **200 parties**. Une partie n'est créée que sur un POST, qui est limité en débit. Quand le plafond est atteint, la création
  **évince la partie la moins récemment jouée** (`updated_at`). Ordre de grandeur : moins de 1 Mo.
- Une ligne illisible (schéma changé) est **journalisée puis recréée** au jour 1, sans bloquer le démarrage : une partie de jeu n'est pas
  une donnée critique, contrairement aux comptes (`CorruptStateError`). Ce choix est commenté dans le code.
- Le service de jeu suit le modèle du service de cycle de vie : il sauvegarde d'abord, puis applique en mémoire. On ne diffuse pas de SSE.
- La croissance des comptes eux-mêmes (`lifecycle_accounts`, partagés avec le site) reste hors périmètre : la limite de débit des POST
  la borne en pratique.

### 6. Livraison

Lots atomiques, une responsabilité chacun (sans limite de lignes depuis la PR #162), en Conventional Commits, en **commits locaux** sur une branche partant de
`feat/terminal-qrx16`, chacun vérifié dans Docker (`npm run check`). Rien n'est poussé sans l'accord de l'utilisateur (`gh` n'est pas
installé sur ce portable). Le rebase sur `origin/main` et le découpage en PR viendront ensuite.

## Laissé au constructeur

- Le découpage exact en fichiers et en lots, les noms internes.
- La forme précise des modèles 3D, la rampe et les couleurs, le nombre d'images (dans les bornes données).
- Les formules exactes (génération du jour, paliers des imprévus, points, report de la veille), tant qu'elles restent pures,
  déterministes et lisibles.
- Les libellés français, dans le ton des écrans actuels.
