---
name: ndi-rendus
description: Prépare les rendus de la Nuit de l'Info pour NamibPulse (sujet national 2018 et défis Toyota TPS, curl-moi ça, Ctrl+Alt+Lab, Decathlon Caméléon, Jour 1 → Dernier jour). À utiliser dès qu'il faut vérifier que le site est prêt pour le jury, écrire ou relire un texte de formulaire de rendu, rassembler liens et comptes de test, ou régénérer la vidéo Jour 1. L'agent prépare, un humain connecté soumet.
---

# Rendus de la Nuit de l'Info (NamibPulse)

But : des rendus exacts, vérifiés et prêts à coller. L'agent prépare tout. Un humain connecté relit, colle et soumet. Avant toute action, lire la section 5 (interdits).

Sources de vérité, dans le dépôt :
- `README.md` : URL publique (encadré « Tester en ligne »), écrans, comptes de démo, défis relevés ;
- `docs/defis/*.md` : une page de rendu par défi (textes, liens, preuves) ;
- `DEPLOY.md` : version en ligne, gel par `PAUSE` ;
- `.agent/skills/tps-pr-ship/SKILL.md` : règles de PR et de gel de `main`.

## 1. Vérifications avant rendu

Faire `U=<URL publique du README>`, puis tout vérifier, juste avant de soumettre. N'envoyer que des GET à l'instance publique.

1. **Le site est en ligne et sert le dernier `main`.**
   ```bash
   git fetch -q origin && git rev-parse origin/main
   curl -s --max-time 10 "$U/api/health"    # {"status":"ok","revision":"<sha>"}
   ```
   Comparer par préfixe : la `revision` est le sha complet ou court. Si elle est en retard, c'est le délai du tirage (2 min, plus la CI). Attendre, ou demander `./deploy.sh --status` sur la machine de déploiement (`DEPLOY.md`).

2. **curl reçoit le terminal (palier éliminatoire).**
   ```bash
   curl -sL --max-time 10 -o accueil.txt -w '%{http_code} %{content_type} %{time_total}s\n' "$U/"
   sed -E 's/\x1b\[[0-9;?]*[A-Za-z]//g' accueil.txt | LC_ALL=C.UTF-8 wc -L    # largeur max : ≤ 80
   grep -ci '<html\|<body\|<div' accueil.txt                                    # 0
   ```
   - **Attendu** : `200 text/plain; charset=utf-8`, en moins de 10 s. La largeur se compte en caractères, après retrait des codes ANSI.
   - **Contenu** : `cat accueil.txt` montre le nom, le propos en trois lignes et la liste des commandes. Le panneau n'apparaît qu'une fois : une animation empilée gâche la copie enregistrée du jury.
   - **Écrans** : vérifier aussi chacun des écrans listés par l'accueil et par `docs/defis/curl-moi-ca.md`.
   - **Autres clients** : refaire la commande depuis un autre réseau (partage 4G), car c'est la condition du jury. Ouvrir la même URL dans un navigateur pour vérifier le site normal.
   - **Durée** : le site reste en ligne jusqu'au 11 décembre.

3. **Les écrans répondent et les comptes de démo marchent.**
   ```bash
   for p in / /voyage /montre /hq /acces /decathlon /log; do
     printf '%s %s\n' "$(curl -s -o /dev/null --max-time 10 -H 'Accept: text/html' -w '%{http_code}' "$U$p")" "$p"
   done
   curl -s --max-time 10 "$U/api/lifecycle/state"    # state.accounts : demo-member actif, demo-pending, demo-paused
   ```
   - **Comptes** : voir le README, section « Comptes de démo » (source : `src/features/account-lifecycle/seed.ts`).
   - **Contrôle visuel** (Playwright ou humain) : sur `/acces`, l'écran « Connexion » liste Camille Durand (QG) et Léa Martin. Un clic ouvre la session, sans mot de passe.
   - **Réinitialisation** : ne pas réinitialiser la démo publique sans accord. « Réinitialiser la démo » efface aussi ce que le jury a créé.

4. **La Quality Gate et la CI de `main` sont vertes.**
   ```bash
   curl -sS "https://sonarcloud.io/api/qualitygates/project_status?projectKey=CapyNDI2025_NDI2026&branch=main"   # "status":"OK"
   curl -s "https://api.github.com/repos/CapyNDI2025/NDI2026/commits/main/check-runs?per_page=30"                # tous "success"
   ```
   Sur `main`, le job `SonarCloud Quality Gate (PR)` est `skipped`, c'est normal. Classement Toyota : https://haingue.github.io/nuitdelinfo2026/.

5. **`main` est gelée (règles Toyota).**
   - **Dernier scan** : c'est lui qui compte, avec −5 s'il régresse et −10 si la Quality Gate est rouge. Une fois le dernier merge en ligne et la gate verte, plus aucune fusion.
   - **Heijunka** : il mesure l'heure UTC d'auteur des commits de `main`. N'écrire aucun commit dans une heure UTC vide ou presque vide en fin de nuit. Par prudence, ne pas fusionner non plus dans une telle heure : le commit de fusion porte l'heure de fusion, et rien ne garantit que `scoring.py` l'ignore (`[À CONFIRMER]`). Contrôle :
     ```bash
     TZ=UTC git log origin/main --since='<AAAA-MM-JJ>T00:00:00Z' --date=format-local:%H --format=%ad | sort | uniq -c
     ```
   - **Figer la version en ligne** : un humain lance `touch ~/ndi2026/PAUSE` sur la machine de déploiement (`DEPLOY.md`).
   - **Liens vers le dépôt** : un texte qui pointe vers `docs/defis/…` ou le README suppose que la page est fusionnée **avant** le gel. Vérifier avec `curl -sI https://github.com/CapyNDI2025/NDI2026/blob/main/<chemin>` (code `200`).

6. **Côté plateforme NDI (un humain connecté).**
   - Le sujet 2018 est choisi sur la page de l'équipe. Sinon, c'est éliminatoire.
   - Un humain lit les champs réels de chaque formulaire : nombre de phrases, longueur, formats et taille de vidéo acceptés. Tant que ce n'est pas fait, chaque forme de rendu reste `[À CONFIRMER]`.

## 2. Rendu de chaque défi

Les formes ci-dessous viennent des énoncés publics. Les confirmer sur le formulaire (1.6). Pour chaque texte : partir de la page `docs/defis/`, l'adapter à la longueur demandée, puis vérifier chaque phrase (section 4).

| Défi | Forme du rendu | À produire | Où le trouver ou le générer |
|---|---|---|---|
| Sujet national 2018 (explorateur) | URL du site, dépôt, description | Un paragraphe : l'histoire, les 3 axes, l'ergonomie fatigue | `docs/defis/sujet-national.md` ; README, « Le produit » |
| Développez façon TPS (Toyota) | Évaluation automatique de `main`, pas de formulaire connu | Si un champ existe : dépôt et un court texte (CI, gate, merge commits, Kaizen) | `docs/defis/tps-toyota.md`, `KAIZEN.md`, classement |
| curl-moi ça (Othila) | URL racine (le jury tape `curl -sL --max-time 10 <URL>`), peut-être un court texte | Commandes, écrans, écriture (POST) et son effet côté web | `docs/defis/curl-moi-ca.md` ; l'accueil curl fait foi pour la liste des commandes |
| Ctrl+Alt+Lab (myDiL) | Lien vers la page, plus 2 à 3 phrases | Les 2 à 3 phrases | `docs/defis/ctrl-alt-lab.md`, section « Texte de présentation » ; page `/montre` |
| Description Produit Caméléon (Decathlon) | URL hébergée, dépôt Git, README détaillé | Le lien du README détaillé, un court texte si un champ existe | `docs/defis/decathlon-cameleon.md` (c'est le README détaillé) ; page `/decathlon` |
| Jour 1 → Dernier jour (FläktGroup) | Vidéo ou GIF de 2 min maximum, lien, 2 comptes de test (utilisateur et admin), paragraphe sur les choix | La vidéo (section 3), le texte des comptes, le paragraphe | `docs/defis/jour1-dernier-jour.md`, sections « Liens et comptes de test », « Choix de conception » et « Scénario de vidéo » ; page `/acces` |

Liens communs : URL publique et écrans (README, « Tester en ligne »), dépôt `https://github.com/CapyNDI2025/NDI2026`, pages `https://github.com/CapyNDI2025/NDI2026/tree/main/docs/defis`.

## 3. Régénérer la vidéo Jour 1

La procédure complète et les scripts sont dans [`scripts/jour1-video.md`](scripts/jour1-video.md). Elle n'a besoin ni de ffmpeg, ni de téléchargement. En résumé :

1. **Serveur local, base neuve.** Créer un worktree détaché sur le commit à filmer, puis le servir avec l'image de dev `ndi2026-web`. Le conteneur fait le build, puis lance `node server/index.ts`. Sa base SQLite est neuve.
2. **Scripts.** Extraire `reset.js` et `jour1-video.js` sous `~/.playwright-mcp/<dossier>/`, car le MCP Playwright ne lit pas ailleurs.
3. **Prise de vue.** Vider `frames/`. Puis, avec `browser_run_code_unsafe` (paramètre `filename`), lancer d'abord `reset.js`, puis `jour1-video.js`. La page est scindée en deux iframes, le membre à gauche et le QG à droite. Une capture JPEG est prise toutes les 100 ms.
4. **Assemblage.** Combler les trous de numérotation, puis lancer GStreamer (`multifilesrc ! jpegdec ! vp8enc ! webmmux`). Mesurer avec `gst-discoverer-1.0` : moins de 2 min.
5. **Contrôle.** Regarder quelques images, arrêter le conteneur, puis noter le déroulé (`tl` renvoyé par le script) dans une fiche hors dépôt.

La vidéo et les images restent **hors dépôt** : elles sont téléversées dans le formulaire.

## 4. Fichier de textes à coller

- **Gabarit** : [`templates/rendus-a-coller.md`](templates/rendus-a-coller.md). Le copier **hors dépôt** (dossier de travail de l'équipe), puis remplacer chaque `{{…}}`.
- **Ne jamais inventer une fonctionnalité.** Chaque phrase s'appuie sur un fait vérifié :
  - le code de `origin/main` (`git grep -n '<libellé>' origin/main -- src server`) ;
  - le site en ligne (curl en GET, Playwright pour un écran) ;
  - ou une page `docs/defis/` à jour.
- **Ce qui n'est pas vérifié** reste dans le texte, marqué `[À CONFIRMER : <ce qu'il faut vérifier>]`. Cela vaut aussi pour une PR fusionnée mais pas encore en ligne, et pour une forme de rendu non lue sur le formulaire.
- **En tête du fichier**, noter le sha de `main`, la révision en ligne et l'heure du relevé.
- **Pour chaque texte**, noter sa longueur en caractères (`printf '%s' "$texte" | wc -m`).
- **Variantes** : quand une phrase dépend d'un merge à venir, prévoir le texte de repli à côté.

## 5. Ce qu'il ne faut jamais faire

- **Soumettre un formulaire sans validation humaine explicite**, que ce soit sur nuitdelinfo.com ou ailleurs. L'agent prépare le texte, un humain colle et soumet. Ne pas cliquer sur « Envoyer », même dans un brouillon.
- **Poster publiquement** : issue, commentaire, ticket chez un organisateur, réseau social, Discord, PR sur un dépôt tiers.
- **Saisir, demander ou stocker un mot de passe ou un jeton.** Si une page demande une connexion, s'arrêter et passer la main à l'humain.
- **Envoyer un POST, réinitialiser la démo ou figer la version sur l'instance publique** sans accord : le jury voit l'état partagé.
- **Versionner les rendus** (textes à coller, vidéo, captures) ou un chemin personnel : le dépôt est public.
- **Ajouter du code applicatif, ou un `.js` hors `src/` et `server/`.** SonarCloud analyse tout le dépôt (`sonar.sources=.`), et ajouter une exclusion est interdit par le règlement Toyota.
- **Fusionner pendant le gel de `main`** (section 1.5).
