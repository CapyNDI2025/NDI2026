# DEPLOY.md — Mise en production sur VPS (Watchtower + Nginx Proxy Manager)

Ce document explique comment déployer automatiquement l'application sur le VPS sans ouvrir de port supplémentaire ni modifier le Nginx Proxy Manager existant.

## Fonctionnement
- À chaque `push` sur `main`, [.github/workflows/deploy.yml](.github/workflows/deploy.yml) exécute `npm run check` et `npm run audit:deps`, puis publie l'image Docker sur `ghcr.io/<owner>/<repo>:latest`.
- L'image de production (`node:22-alpine`, utilisateur **non-root** `node`) lance le serveur Node sur le port interne **`8080`** (inchangé) : il sert le front statique, l'API `/api/*` et le temps réel (SSE), avec les en-têtes de sécurité HTTP.
- Santé : `/healthz` (utilisé par le `HEALTHCHECK` de l'image) et `/api/health`.
- Données : la base SQLite est écrite dans `/app/data` (seul dossier de l'application appartenant à l'utilisateur `node`), monté sur le volume nommé `ndi2026-data` pour survivre aux mises à jour.
- Sur le VPS, [compose.prod.yaml](compose.prod.yaml) lance :
  - `ndi2026-web` (serveur Node sur le port interne `8080`, branché au réseau Docker de Nginx Proxy Manager, volume `ndi2026-data`).
  - `ndi2026-watchtower` (vérifie toutes les 60s s'il y a une nouvelle image et met à jour uniquement `ndi2026-web`).
- Migration depuis l'ancienne image nginx : recopier le nouveau `compose.prod.yaml` sur le VPS puis relancer une fois `docker compose -f compose.prod.yaml up -d`. Watchtower recrée le conteneur avec sa configuration existante : sans cette étape, le volume n'est pas monté (la base repart de zéro à chaque mise à jour) et `init: true` n'est pas appliqué (arrêt lent à chaque mise à jour).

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
5. Dans Nginx Proxy Manager, ajouter un *Proxy Host* pointant vers `http://ndi2026-web:8080`.
