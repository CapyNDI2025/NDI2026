# Défi « curl-moi ça » (Othila Academy) : rendu

## La commande du jury

```
curl -sL --max-time 10 https://ndi2026.picokeebs.fr/
```

C'est NamibPulse, le même site que dans le navigateur, servi par le même serveur Node et avec les mêmes données. Seul le client change. Dans l'histoire du site, c'est la **liaison satellite bas débit** : le cockpit de l'expédition en texte, pour un terminal au milieu du désert.

> **Version décrite.** Cette page décrit le terminal de `main`, PR #191 comprise (un même identifiant de compte en curl et sur `/acces`). La PR #168 (`feat/terminal-cockpit-coherence`, 4/12 vers 05 h 30) a apporté l'écran fixe par défaut, `?anime`, `?nocolor`, le nom NAMIBPULSE, les alias `/hq` et `/acces` et la route `GET /api/game/board`. Avant elle, l'accueil s'appelait « NAMIB FLOW » et l'animation était servie par défaut (`?fixe` pour l'écran fixe). Pour connaître la version en ligne : `curl -s https://ndi2026.picokeebs.fr/api/health` renvoie sa `revision`.

## Comment le serveur reconnaît un terminal

`server/terminal/negotiate.ts` (`wantsTerminal`) :

- un en-tête `Accept` qui contient `text/html` (un navigateur) garde le site normal ;
- un `Accept` qui demande `text/plain`, ou un `User-Agent` `curl/`, `wget/`, `httpie/` ou `xh/`, reçoit la version terminal ;
- la réponse est en `text/plain; charset=utf-8`, avec `Vary: Accept, User-Agent` ;
- l'API (`/api/…`), `/healthz` et les fichiers (un point dans le dernier segment) restent toujours au site.

Les commandes affichées à l'écran reprennent l'adresse par laquelle on est venu (`siteUrl`, en-têtes `Host` et `X-Forwarded-Proto`). Un hôte suspect ou de plus de 42 caractères, port compris, est ignoré : la plus longue commande tient alors sur 80 colonnes sans couper l'URL. L'adresse de production, `ndi2026.picokeebs.fr`, en fait 20.

## Palier 1 : l'accueil

`curl -sL https://ndi2026.picokeebs.fr/` (`server/terminal/home.ts`) affiche, sans aucune balise HTML :

- le nom de l'application, **NAMIBPULSE**, dans un cadre sarcelle, avec le sous-titre « Liaison satellite bas débit » ;
- le propos en trois lignes :

  ```
  Léa Martin traverse le Namib, jour 47,
  montre NamibPulse X1, robot-mule QrX16.
  Le QG Star Command veille sur elle.
  ```

- **QG EN DIRECT** : le nombre de dossiers, d'actifs, d'attentes et de pauses, lus dans l'état partagé avec `/acces` ;
- « Comment jouer » en 6 lignes, puis la commande « Créer son perso » ;
- « Le même cockpit dans un navigateur » : `/montre`, `/hq` et `/acces`, avec les prénoms des comptes de démo ;
- **Commandes** : registre, salle du QG, création de son perso (puis sa journée sur `/aventurier/N/journee`), `?anime`, `?nocolor` et retour à l'accueil, chacun avec sa commande `curl` prête à copier.

Chaque écran se termine par cette même liste de commandes (`commandsFooter` dans `menu.ts`). Le jury n'est donc jamais sans suite.

## Palier 2 : le parcours

| Commande | Écran | Contenu |
|---|---|---|
| `curl -sL …/` | Accueil | Présentation, QG en direct, commandes |
| `curl -sL …/equipe` (alias `…/acces`) | Registre de l'expédition | Les membres de l'expédition : les mêmes comptes que `/acces` sur le site, avec leur identifiant de compte (colonne « Compte »), leur statut, leur jour et leur étape |
| `curl -sL …/qg` (alias `…/hq`) | Salle du QG | Imprévus en cours, classement des aventuriers, interventions possibles |
| `curl -sL …/aventurier/1` | Fiche de l'aventurier n°1 (Léa Martin dans la démo) | Dossier, ligne « Compte » (l'identifiant à utiliser sur `/acces`), suivi de la demande, historique, décisions du QG possibles selon le statut. Pour Léa, un rappel précise qu'elle vit son jour 47 sur sa montre (`/montre`) et que sa partie d'entraînement repart du jour 1 |
| `curl -sL …/aventurier/1/journee` | Journée de l'aventurier n°1 | Jour en cours, constantes, imprévu éventuel, « Que faire maintenant » (commandes prêtes), derniers événements |

`…` vaut `https://ndi2026.picokeebs.fr`. Un chemin inconnu répond 404 avec « Écran inconnu » et la liste des commandes. Une méthode autre que GET, HEAD ou un POST prévu répond 405. Les aventuriers sont numérotés dans l'ordre d'arrivée des comptes (`dossiers.ts`).

## Palier 3 : l'interaction (écritures POST)

Toutes les écritures passent par `server/terminal/post.ts`, puis par le même `LifecycleService` que l'API du site. Chaque changement est donc enregistré dans SQLite et diffusé aux navigateurs ouverts par le flux SSE `/api/lifecycle/stream`.

| Commande | Effet | Côté web |
|---|---|---|
| `curl -sL -d "nom=Ada Lovelace&role=science&jours=7" …/nouveau` | Crée un perso : dépose une demande d'accès, la fait examiner puis valider au nom de l'administration du QG, et crée sa partie au jour 1. Réponse 201 : « Perso créé : aventurier n°N, validé par le QG. » puis « Compte ada.lovelace : le même pour se connecter sur le site. » | Le compte apparaît sur `/acces` sans recharger, avec la mention « créé depuis le terminal », et on peut s'y connecter ; sur `/hq`, il rejoint la carte « L'équipe de l'expédition » et le panneau « Liaison satellite bas débit » (« Aventuriers en liaison ») |
| `curl -sL -d "action=valider" …/aventurier/<n>` | Décision du QG sur un dossier : `examiner`, `valider`, `pause`, `reprendre`, `refuser`. `pause` et `refuser` exigent `&motif=…`. Une décision impossible au statut actuel répond 409 | Le statut change sur `/acces`, côté membre comme côté QG |
| `curl -sL -d "action=sante&fatigue=frais&hydratation=bonne" …/aventurier/<n>/journee` | Joue la journée. La première étape est le bilan santé : `fatigue=frais\|fatigue\|epuise`, `hydratation=bonne\|moyenne\|faible`. Une valeur hors liste, par exemple `fatigue=2`, répond 400 avec la syntaxe attendue. Puis `action=valider`. L'écran « Que faire maintenant » donne à chaque étape les commandes possibles (`action=cocher&objet=tout`, `action=sortie&profil=reco`, `action=avancer`, `action=dormir`…) | Le jour, le score et l'imprévu en cours s'affichent sur `/hq`, dans « Aventuriers en liaison » (lu sur `GET /api/game/board`) |
| `curl -sL -d "action=ravitailler&aventurier=1" …/qg` | Intervention du QG sur une partie (`ravitailler` ou `helico`) | Visible au terminal sur `/qg` |

Paramètres de `/nouveau` : `role=exploration|medecine|logistique|science`, `jours=3` à `30` (7 par défaut). Le nom est nettoyé (caractères de contrôle, emoji et caractères à double largeur retirés) et limité à 40 caractères, pour ne jamais casser les 80 colonnes.

Vérification faite le 4/12 vers 07 h sur un serveur local lancé depuis `main` : `POST /nouveau` répond 201 et crée `ada.lovelace`, actif, n°4 dans `/equipe`. Sur sa journée, `fatigue=frais&hydratation=bonne` répond 200 et `fatigue=2` répond 400. La production n'a été lue qu'en GET (`/`, `/equipe`, `/qg`, `/aventurier/1`).

**Visibilité web** : ce que fait un POST se voit à la fois sur `/acces` et sur `/hq`.

- **`/acces`** : le dossier créé ou décidé en terminal arrive sans recharger, par le flux SSE, côté membre comme côté QG.
- **`/hq`** (Star Command) : la carte « L'équipe de l'expédition » liste le nouveau compte. Le panneau « Liaison satellite bas débit » (`CurlLiaisonPanel`, PR #175) affiche la commande pour créer son perso et la liste « Aventuriers en liaison » : jour, phase, score, rang et imprévu en cours de chaque partie jouée en curl. Le panneau relit `GET /api/game/board` toutes les 4 secondes. Sans partie, il affiche « Aucun aventurier en liaison pour l'instant : le premier curl -d apparaîtra ici. »
- **`/`** : l'accueil montre la commande `curl` à copier, avec un bouton « Copier la commande curl ».

## Palier 4 : le panache

- Couleurs ANSI 256 (`server/terminal/ansi.ts`) : sarcelle pour les titres et les cadres, sable et orange pour les repères, vert, ambre et rouge pour les statuts.
- Cadres en caractères de boîte, tableaux alignés, jauges `█░` pour la batterie et la progression (`layout.ts`).
- **Scènes 3D en ASCII** calculées par le serveur (`server/terminal/3d/`, 15 scènes) : robot, camp, parabole du QG, casque, panneau solaire, sac, balise, rover, tente sous la lune, hélicoptère… et une scène par imprévu (serpent, tempête, soleil pour le coup de chaleur, antenne pour la batterie, balise pour l'immobilité). Chaque scène fait 36 × 12 caractères.
- `?anime` sur n'importe quel écran lit la scène en rotation : 12 images à 125 ms d'intervalle (1,5 s), le curseur remontant entre deux images (`stream.ts`). Sans `?anime`, l'écran est **fixe** : c'est la sortie que la copie enregistrée du jury contient.
- `?nocolor` sur n'importe quel écran, POST compris, retire toutes les séquences ANSI (équivalent HTTP de `NO_COLOR`).

## Règles du défi

| Règle | Comment elle est tenue |
|---|---|
| 80 colonnes | `WIDTH = 80` dans `layout.ts`. Le panneau texte fait 40 colonnes et la scène 36. Les commandes trop longues sont coupées avant l'URL par `\`. La largeur est comptée en caractères visibles, codes ANSI exclus |
| Moins de 10 s | Écran fixe immédiat ; l'animation dure 1,5 s |
| Pas d'authentification | Tous les écrans sont publics ; les décisions du terminal sont prises au nom de l'administration du QG |
| UTF-8, pas de HTML | `text/plain; charset=utf-8` |
| En ligne jusqu'au 11 décembre | Instance de production (VPS de l'équipe) déployée depuis `main` |
| Lien avec le sujet national | Le terminal est la liaison satellite de l'explorateur : mêmes comptes, même QG Star Command, même robot QrX16, journée en 6 étapes comme `/voyage` |

## Code et tests

- `server/terminal/` : négociation, écrans, menu, écritures, mise en page, animation ; les fichiers ont leur test colocalisé (`*.test.ts`).
- `server/game/` : le jeu des aventuriers (journée, sortie, imprévus, score, interventions du QG), stocké dans SQLite.
- Spécification d'origine : [docs/superpowers/specs/2026-12-04-terminal-jeu-aventuriers-design.md](../superpowers/specs/2026-12-04-terminal-jeu-aventuriers-design.md).
