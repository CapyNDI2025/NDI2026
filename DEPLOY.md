# DEPLOY.md — Mise en production sur VPS (Watchtower + Nginx Proxy Manager)

Ce document explique comment déployer automatiquement l'application sur le VPS sans ouvrir de port supplémentaire ni modifier le Nginx Proxy Manager existant.

## Fonctionnement
- À chaque `push` sur `main`, [.github/workflows/deploy.yml](.github/workflows/deploy.yml) exécute `npm run check` et `npm run audit:deps`, puis publie l'image Docker sur `ghcr.io/<owner>/<repo>:latest` et sous le tag immuable `sha-<commit complet>`.
- L'image de production (Node `22.23.5-alpine`, épinglé par digest, utilisateur **non-root** `node`) lance le serveur Node sur le port interne **`8080`** (inchangé) : il sert le front statique, l'API `/api/*` et le temps réel (SSE), avec les en-têtes de sécurité HTTP.
- Santé : `/healthz` (utilisé par le `HEALTHCHECK` de l'image) et `/api/health`.
- Données : la base SQLite est écrite dans `/app/data` (seul dossier de l'application appartenant à l'utilisateur `node`), monté sur le volume nommé `ndi2026-data` pour survivre aux mises à jour.
- Sur le VPS, [compose.prod.yaml](compose.prod.yaml) lance :
  - `ndi2026-web` (serveur Node sur le port interne `8080`, branché au réseau Docker de Nginx Proxy Manager, volume `ndi2026-data`).
  - `ndi2026-watchtower` (vérifie toutes les 60s s'il y a une nouvelle image et met à jour uniquement `ndi2026-web`).
- Migration depuis l'ancienne image nginx : recopier le nouveau `compose.prod.yaml` sur le VPS puis relancer une fois `docker compose -f compose.prod.yaml up -d`. Watchtower recrée le conteneur avec sa configuration existante : sans cette étape, le volume n'est pas monté (la base repart de zéro à chaque mise à jour) et `init: true` n'est pas appliqué (arrêt lent à chaque mise à jour).


## Production : `https://ndi2026.picokeebs.fr`

- VPS, dossier `~/ndi2026` : `compose.prod.yaml` et `.env` (`IMAGE_NAME=ghcr.io/capyndi2025/ndi2026:sha-<commit>`, `NPM_NETWORK=proxy`). Le paquet GHCR est public : aucun `docker login` n'est nécessaire, mais `~/.docker/config.json` doit exister (`{}` suffit), sinon Docker crée un dossier à sa place et Watchtower ne démarre pas.
- Le réseau de Nginx Proxy Manager sur ce VPS s'appelle `proxy` (et non `nginx-proxy-manager_default`, qui y est vide).
- Proxy Host NPM : `ndi2026.picokeebs.fr` → `http://ndi2026-web:8080`, certificat Let's Encrypt, Force SSL, HTTP/2, Block Common Exploits. L'animation du terminal (`?anime`) passe en direct grâce à l'en-tête `X-Accel-Buffering: no`.
- Version figée sur un tag `sha-<commit>` : pour la changer, modifier `IMAGE_NAME` puis `docker compose -f compose.prod.yaml up -d`. Avec `:latest`, Watchtower déploie chaque fusion sur `main` en une minute, sans retour arrière automatique.
- Vérifier : `curl -s https://ndi2026.picokeebs.fr/api/health` (champ `revision`).

## Instance de test aquarius (déploiement continu par tirage)

- Serveur de l'école (dossier `~/ndi2026`, conteneur `ndi2026-test`, volume SQLite conservé entre versions).
- **Adresse publique (rendus et jury)** : `https://pixelpostmortem-hq.tail2479d8.ts.net:10000/`, ouverte par Tailscale Funnel vers ce conteneur. C'est l'adresse du README, des pages de `docs/defis/` et de la commande `curl -sL --max-time 10 https://pixelpostmortem-hq.tail2479d8.ts.net:10000/`. Elle doit rester en ligne jusqu'au 11 décembre (règle du défi curl).
- L'ancienne adresse `https://pixelpostmortem-hq.tail2479d8.ts.net:8445/` n'est joignable que depuis le tailnet de l'équipe : elle ne sert pas de lien de rendu.
- **Tirage, pas de poussée** : GitHub n'a aucun accès entrant (dépôt public, aucune clé SSH ni Tailscale dans ses secrets). Toutes les 2 minutes, une tâche cron d'aquarius lit le dernier commit de `main`, et si l'image `ghcr.io/capyndi2025/ndi2026:sha-<commit>` existe (donc si la CI a réussi), la déploie, attend `healthy` et revient automatiquement à la version précédente en cas d'échec. Journal : `~/ndi2026/deploy.log`.
- Commandes sur aquarius : `./deploy.sh --status` (version en ligne), `./deploy.sh --image <ref ghcr>` (image de la CI), `./deploy.sh <branche|sha>` (construction locale pour tester une branche), `./deploy.sh --rollback`.
- **Vérifier la version en ligne** : `GET /api/health` renvoie la `revision` (sha du commit) de l'image en ligne.
- **Figer une version** (démo) : `touch ~/ndi2026/PAUSE` ; reprendre : `rm ~/ndi2026/PAUSE`.

---

## Prompt à donner à ton agent IA sur le VPS

Copie-colle ce prompt à l'agent qui tourne sur ton VPS quand tu seras prêt à mettre en ligne :

```text
Je veux déployer mon projet web NDI 2026 en production sur ce VPS avec Docker + Watchtower, sans ouvrir de nouveau port sur l'hôte et sans modifier mon conteneur Nginx Proxy Manager existant.

Voici le contexte :
- Le dépôt GitHub est public et publie une image Docker sur `ghcr.io/<TON_COMPTE_OU_ORGA>/<TON_REPO>:latest` à chaque push sur `main`.
- Le fichier `compose.prod.yaml` du projet contient les services `web` (`ndi2026-web`, labellisé pour Watchtower, écoutant sur le port interne 8080) et `watchtower` (qui utilise `--label-enable --cleanup --interval 60` et `~/.docker/config.json:/config.json:ro`).
- Tout le trafic HTTP/HTTPS passe par mon Nginx Proxy Manager existant.

Exécute les étapes suivantes :
1. Vérifie avec `docker network ls` le nom exact du réseau Docker utilisé par mon Nginx Proxy Manager existant.
2. Vérifie que le package GHCR est bien public (sinon, configure `docker login ghcr.io` avec un Personal Access Token `read:packages`).
3. Crée un dossier dédié (ex: `~/ndi2026`) contenant `compose.prod.yaml` et un fichier `.env` avec :
   - `IMAGE_NAME=ghcr.io/<TON_COMPTE_OU_ORGA>/<TON_REPO>:latest`
   - `NPM_NETWORK=<le réseau Docker exact de Nginx Proxy Manager>`
4. Lance la stack avec `docker compose -f compose.prod.yaml up -d` et vérifie avec `docker ps` et `docker logs` que `ndi2026-web` (healthy) et `ndi2026-watchtower` tournent sans erreur.
5. Une fois que tout tourne, indique-moi les valeurs exactes à saisir dans l'interface web de Nginx Proxy Manager pour le Proxy Host (`http://ndi2026-web:8080`).
```

---

## Checklist manuelle rapide (si tu le fais sans agent)

1. *(Optionnel si le package GHCR n'est pas encore public)* Créer un PAT GitHub (`read:packages`) et lancer sur le VPS :
   ```bash
   docker login ghcr.io -u <username-github>
   ```
2. Trouver le réseau Docker de Nginx Proxy Manager :
   ```bash
   docker network ls
   ```
3. Copier `compose.prod.yaml` sur le VPS et créer un `.env` à côté :
   ```env
   IMAGE_NAME=ghcr.io/<ton-compte-ou-orga>/<ton-repo>:latest
   NPM_NETWORK=<nom-du-reseau-npm>
   ```
4. Démarrer :
   ```bash
   docker compose -f compose.prod.yaml up -d
   ```
5. Dans Nginx Proxy Manager, ajouter un *Proxy Host* pointant vers `http://ndi2026-web:8080` ; `compose.prod.yaml` fixe `TRUST_PROXY=1` pour que la limitation de débit identifie chaque visiteur par l'adresse que NPM ajoute à la fin de `X-Forwarded-For`, au lieu de les regrouper sous l'adresse du proxy.
