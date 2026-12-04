#!/usr/bin/env bash
set -euo pipefail

repo_root="$(git rev-parse --show-toplevel)"
cd "$repo_root"

git config core.hooksPath .githooks
hooks_path="$(git config --get core.hooksPath)"
if [[ "$hooks_path" != ".githooks" ]]; then
  echo "❌ [TPS Init] Impossible d'activer core.hooksPath=.githooks" >&2
  exit 1
fi
echo "✅ [TPS Init] Hooks Git activés ($hooks_path)"

toyota_wf=".github/workflows/appeler-tps-challenge.yml"
if [[ -n "$(git status --porcelain -- "$toyota_wf")" ]]; then
  echo "❌ [TPS Andon] $toyota_wf a été modifié localement : restaurez-le immédiatement." >&2
  exit 1
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "❌ [TPS Init] Docker est requis (exécution 100 % Docker obligatoire)." >&2
  exit 1
fi

docker compose up -d
echo "✅ [TPS Init] Conteneur Docker 'web' prêt."

git fetch origin --prune
branch="$(git rev-parse --abbrev-ref HEAD)"
main_commits="$(git rev-list --count origin/main 2>/dev/null || echo "0")"
echo "ℹ️  [TPS Init] Branche : $branch | Commits sur origin/main : $main_commits (cible Heijunka ≥ 20)"

if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  echo "✅ Mode autonome GitHub actif (gh prêt)."
else
  echo "⚠️  [TPS Init] GitHub CLI absent ou non authentifié : PR à ouvrir et fusionner depuis l'interface web (« Create a merge commit »), ou 'gh auth login' pour le merge auto."
fi
