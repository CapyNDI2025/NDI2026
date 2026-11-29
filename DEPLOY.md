# DEPLOY.md — Mise en production sur VPS (Watchtower + Nginx Proxy Manager)

Ce document explique comment déployer automatiquement l'application sur le VPS sans ouvrir de port supplémentaire ni modifier le Nginx Proxy Manager existant.

## Fonctionnement
- À chaque `push` sur `main`, [.github/workflows/deploy.yml](.github/workflows/deploy.yml) exécute `npm run check` puis publie l'image Docker sur `ghcr.io/<owner>/<repo>:latest`.
- Sur le VPS, [compose.prod.yaml](compose.prod.yaml) lance :
  - `ndi2026-web` (Nginx statique sur le port interne `80`, branché au réseau Docker de Nginx Proxy Manager).
  - `ndi2026-watchtower` (vérifie toutes les 60s s'il y a une nouvelle image et met à jour uniquement `ndi2026-web`).

---

## Prompt à donner à ton agent IA sur le VPS

Copie-colle ce prompt à l'agent qui tourne sur ton VPS quand tu seras prêt à mettre en ligne :

```text
Je veux déployer mon projet web NDI 2026 en production sur ce VPS avec Docker + Watchtower, sans ouvrir de nouveau port sur l'hôte et sans modifier mon conteneur Nginx Proxy Manager existant.

Voici le contexte :
- Le dépôt GitHub est privé et publie une image Docker sur `ghcr.io/<TON_COMPTE_OU_ORGA>/<TON_REPO>:latest` à chaque push sur `main`.
- Le fichier `compose.prod.yaml` du projet contient les services `web` (`ndi2026-web`, labellisé pour Watchtower) et `watchtower` (qui utilise `--label-enable --cleanup --interval 60` et `~/.docker/config.json:/config.json:ro`).
- Tout le trafic HTTP/HTTPS passe par mon Nginx Proxy Manager existant.

Exécute les étapes suivantes :
1. Vérifie avec `docker network ls` le nom exact du réseau Docker utilisé par mon Nginx Proxy Manager existant.
2. Vérifie si `docker login ghcr.io` est déjà configuré dans `~/.docker/config.json`. Si non, demande-moi mon username GitHub et un Personal Access Token (PAT classic avec `read:packages`) pour exécuter `docker login ghcr.io`.
3. Crée un dossier dédié (ex: `~/ndi2026`) contenant `compose.prod.yaml` et un fichier `.env` avec :
   - `IMAGE_NAME=ghcr.io/<TON_COMPTE_OU_ORGA>/<TON_REPO>:latest`
   - `NPM_NETWORK=<le réseau Docker exact de Nginx Proxy Manager>`
4. Lance la stack avec `docker compose -f compose.prod.yaml up -d` et vérifie avec `docker ps` et `docker logs` que `ndi2026-web` et `ndi2026-watchtower` tournent sans erreur.
5. Une fois que tout tourne, indique-moi les valeurs exactes à saisir dans l'interface web de Nginx Proxy Manager pour le Proxy Host (`http://ndi2026-web:80`).
```

---

## Checklist manuelle rapide (si tu le fais sans agent)

1. Créer un PAT GitHub (`read:packages`) et lancer sur le VPS :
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
5. Dans Nginx Proxy Manager, ajouter un *Proxy Host* pointant vers `http://ndi2026-web:80`.
