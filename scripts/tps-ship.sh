#!/usr/bin/env bash
set -euo pipefail

if [[ "$#" -lt 1 || -z "${1// }" ]]; then
  echo "Usage: ./scripts/tps-ship.sh \"<type>(<scope>): <titre>\" [\"<résumé>\"]" >&2
  exit 1
fi

title="$1"
body="${2:-$1}"
repo_root="$(git rev-parse --show-toplevel)"
cd "$repo_root"

branch="$(git rev-parse --abbrev-ref HEAD)"
if [[ "$branch" == "main" || "$branch" == "HEAD" ]]; then
  echo "❌ [TPS Poka-Yoke] Livraison interdite depuis '$branch'. Crée une branche courte depuis origin/main." >&2
  exit 1
fi

if [[ -n "$(git status --porcelain)" ]]; then
  echo "❌ [TPS Poka-Yoke] Working tree non propre. Commit tes changements (Conventional Commits) avant ./scripts/tps-ship.sh." >&2
  exit 1
fi

git fetch origin main --quiet
toyota_wf=".github/workflows/appeler-tps-challenge.yml"
if git diff --name-only origin/main...HEAD | grep -qx "$toyota_wf"; then
  echo "❌ [TPS Andon] Modification interdite de $toyota_wf (vérifié par SHA-256 Toyota)." >&2
  exit 1
fi

pattern='Math\.random\s*\(|dangerouslySetInnerHTML|@ts-ignore|@ts-expect-error|oxlint-disable|console\.log\s*\(|\b(TODO|FIXME|HACK)\b'
bad_lines="$(
  git diff -U0 origin/main...HEAD -- 'src/**' ':!*.test.*' ':!*.spec.*' ':!src/test/**' \
    | grep -E '^\+[^+]' \
    | grep -En "$pattern" || true
)"
if [[ -n "$bad_lines" ]]; then
  echo "❌ [TPS Poka-Yoke] Anti-pattern SonarCloud détecté dans src/ :" >&2
  echo "$bad_lines" >&2
  exit 1
fi

if ! docker compose ps --status running --services 2>/dev/null | grep -qx web; then
  docker compose up -d
fi
echo "🔍 [TPS Jidoka] Validation Docker (npm run check + audit:deps)..."
docker compose exec -T web npm run check
docker compose exec -T web npm run audit:deps

git push -u origin HEAD

if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  pr_number="$(gh pr view --json number -q .number 2>/dev/null || true)"
  if [[ -z "$pr_number" ]]; then
    gh pr create --base main --title "$title" --body "$body"
    pr_number="$(gh pr view --json number -q .number)"
  fi

  for _ in 1 2 3 4 5 6; do
    if gh pr checks "$pr_number" >/dev/null 2>&1; then
      break
    fi
    sleep 5
  done

  if ! gh pr checks "$pr_number" --watch; then
    echo "🚨 [ANDON] Un check CI ou SonarCloud a échoué sur la PR #$pr_number. Arrêt de ligne : corrige avant toute nouvelle feature !" >&2
    exit 1
  fi

  gh pr merge "$pr_number" --merge --delete-branch
  git checkout main
  git pull --ff-only
  echo "✅ [TPS Ship] PR #$pr_number mergée (--merge, Heijunka préservé) et main synchronisée."
else
  echo "ℹ️  [TPS Ship] Branche '$branch' poussée. Sans 'gh' : ouvre et fusionne la PR depuis l'interface web (ou exécute 'gh auth login' pour le merge auto)."
  echo "👉 Créer la PR : https://github.com/CapyNDI2025/NDI2026/compare/main...${branch}?expand=1"
  echo "   Titre  : $title"
  echo "   Résumé : $body"
  echo "   Fusion : bouton « Create a merge commit » une fois 'check' et 'SonarCloud Quality Gate (PR)' verts (jamais Squash ni Rebase)."
fi
