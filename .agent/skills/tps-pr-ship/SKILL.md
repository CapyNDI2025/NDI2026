---
name: tps-pr-ship
description: Use whenever creating, checking, fixing, or merging Pull Requests into main under the Toyota TPS Challenge (Haingue/nuitdelinfo2026). Guarantees zero SonarCloud, Trivy, CI, or Heijunka issues.
---

# TPS Zero-Defect PR & Merge Skill

Standard operating procedure for every AI agent (Antigravity/Gemini, Claude Code, Copilot) contributing to `CapyNDI2025/NDI2026`. Goal: **100/100 + +8 bonus** with **zero** broken runs on `main`.

## 1. Bootstrap & Isolation

1. If `git config --get core.hooksPath` is not `.githooks` or Docker `web` is stopped, run:
   ```bash
   ./scripts/tps-init.sh
   ```
2. Always start from updated `origin/main` on a short dedicated branch:
   ```bash
   git fetch origin && git checkout -b <type>/<short-slug> origin/main
   ```
3. **Hard prohibitions**:
   - NEVER commit or push directly to `main`.
   - NEVER run `npm` or `node` directly on the host — always `docker compose exec -T web ...` (from a git worktree: `docker run --rm -v "$PWD:/src:ro" ndi2026-web sh -c 'cp -r /src/. /app/ && npm run check'`).
   - NEVER touch `.github/workflows/appeler-tps-challenge.yml`.
   - NEVER lower coverage thresholds or use `oxlint-disable`, `@ts-ignore`, `@ts-expect-error`, or `any`.

## 2. Zero-Defect Pre-Ship Checklist (SonarCloud + Trivy + Docker)

Verify every item **before** calling `./scripts/tps-ship.sh`:

- **TypeScript & React**:
  - Mark all React props and immutable fields `readonly` (`typescript:S6759`, `typescript:S2933`).
  - No single-iteration `for ... { ...; break }` loops (`typescript:S1751`) — use `.keys().next()` or counted eviction without dead branches.
  - Keep functions ≤ 40 lines, nesting depth ≤ 3, cyclomatic complexity ≤ 12.
  - Zero `any`, non-null `!` (outside tests), empty `catch`, `Math.random()`, `TODO`/`FIXME`/`HACK`, or `console.log`.
- **Duplication (`< 3 %` SonarCloud, `0` jscpd clone at 50 tokens, tests included)**: factorize shared helpers, SQL queries, and styles before pushing.
- **Coverage (`100 %` lines, branches, functions and statements on every touched file, `0` dead branches)**: every module in `src/` and `server/` needs a colocalized `*.test.ts(x)`.
- **Shell scripts & hooks**: always use `[[ ... ]]` instead of `[ ... ]` (`shell:S7688`).
- **Dockerfiles**: explicit `COPY` only (never `COPY . .`), keep non-root `USER`, keep `Dockerfile.prod` in sync if adding new `tsconfig.*.json` or top-level source directories, and verify with `docker build -f Dockerfile.prod`.
- **GitHub Actions**: pin third-party actions (`non-actions/*`) to full 40-char commit SHA (`githubactions:S7637`).
- **Trivy Supply Chain (`0` HIGH/CRITICAL, `0` secrets)**: `npm run audit:deps` must pass; never write realistic fake keys/JWTs even in tests or docs (use neutral `'sample-value'`).

## 3. Ship & Auto-Merge Flow (`./scripts/tps-ship.sh`)

Keep each PR atomic (one clear responsibility, no line cap). Split work with several responsibilities into sequential PRs (1: pure logic + tests, 2: UI + CSS Modules + tests, 3: minimal `App.tsx` integration with `<ErrorBoundary>`).

1. Stage and commit using Conventional Commits (`feat(scope): ...`, `fix(scope): ...`, `refactor(scope): ...`, `test(scope): ...`, `docs(scope): ...`): one real logical step per commit, pushed right away (`git push -u origin HEAD`), without padding the code.
2. Run the 1-command ship gate:
   ```bash
   ./scripts/tps-ship.sh "<type>(<scope>): <title>" "<short summary>"
   ```
   This enforces workflow/static guards, runs `docker compose exec -T web npm run check` + `audit:deps`, pushes, opens the PR, runs `gh pr checks --watch`, merges with **`--merge --delete-branch`** (NEVER `--squash` or `--rebase`), and resyncs `main`.
3. **Without `gh`** (not installed on every machine): the script pushes and prints the `compare/main...<branch>` link. Open the PR there, wait for `check` and `SonarCloud Quality Gate (PR)` to be green, then merge with **Create a merge commit** (never *Squash and merge* or *Rebase and merge*) and delete the branch.

## 4. Andon Cord (Diagnosing & Fixing a Red PR)

If `check` or `SonarCloud Quality Gate (PR)` fails or is pending, **STOP** — never force-merge.

1. Inspect the exact SonarCloud PR gate & issues:
   ```bash
   curl -sS "https://sonarcloud.io/api/qualitygates/project_status?projectKey=CapyNDI2025_NDI2026&pullRequest=<PR>"
   curl -sS "https://sonarcloud.io/api/issues/search?componentKeys=CapyNDI2025_NDI2026&pullRequest=<PR>&resolved=false"
   ```
2. Fix the root cause on the PR branch, re-run `docker compose exec -T web npm run check`, commit, push, and wait for `gh pr checks <PR> --watch` (or the PR page) to turn 100 % green before merging with a merge commit.

## 5. Heijunka Pacing & End-of-Night Freeze

- Heijunka scores the UTC **author** hour of the commits on `main`, not the merge time: merge commits bring every atomic commit with its real writing time. Commit and push steadily all night.
- Avoid burst-merging a large backlog of queued PRs in a single minute (it cancels CI analyses).
- **Freeze `main` before delivery**, with `main` and the Quality Gate green: the scoring removes 5 points if the last batch regresses and 10 if the gate is red, and a new hour with only a few commits lowers Heijunka.
