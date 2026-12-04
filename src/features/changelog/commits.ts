import { formatDate, formatDateTime } from '../account-lifecycle/format.ts'
import { formatTime, gitRecord, isSha } from './changelog.ts'

/** Commit de `main` tel que la CI l'extrait de l'historique complet (`public/commits.json`). */
export interface RawCommit {
  readonly sha: string
  readonly parents: readonly string[]
  readonly date: string
  readonly subject: string
}

export interface Commit {
  readonly sha: string
  readonly shortSha: string
  readonly parents: readonly string[]
  readonly date: number
  readonly subject: string
}

export type CommitGraph = ReadonlyMap<string, Commit>

function isRawCommit(value: unknown): value is RawCommit {
  const parents = gitRecord(value)?.parents
  return Array.isArray(parents) && parents.every(isSha)
}

function toCommit(raw: RawCommit): Commit {
  return { sha: raw.sha, shortSha: raw.sha.slice(0, 7), parents: raw.parents, date: Date.parse(raw.date), subject: raw.subject }
}

/** Historique indexé par sha ; un commit invalide est ignoré, un document invalide donne un historique vide. */
export function parseRawCommits(json: unknown): CommitGraph {
  const commits = Array.isArray(json) ? json.filter(isRawCommit).map(toCommit) : []
  return new Map(commits.map((commit): [string, Commit] => [commit.sha, commit]))
}

/**
 * Commits atteignables depuis `heads` sans passer par `stop`. Un parent absent (historique tronqué) arrête sa branche,
 * et chaque commit n'est visité qu'une fois : le parcours est borné par la taille de l'historique.
 */
function walk(graph: CommitGraph, heads: readonly string[], stop: ReadonlySet<string> = new Set()): Commit[] {
  const seen = new Set(stop)
  const found: Commit[] = []
  const stack = [...heads]
  for (let sha = stack.pop(); sha !== undefined; sha = stack.pop()) {
    const commit = graph.get(sha)
    if (commit !== undefined && !seen.has(sha)) {
      seen.add(sha)
      found.push(commit)
      stack.push(...commit.parents)
    }
  }
  return found
}

/** Commits apportés par un merge (atteignables depuis ses parents fusionnés, pas depuis le premier), par heure, sans merges. */
export function commitsOf(graph: CommitGraph, mergeSha: string): readonly Commit[] {
  const parents = graph.get(mergeSha)?.parents ?? []
  const base = new Set(walk(graph, parents.slice(0, 1)).map((commit) => commit.sha))
  return walk(graph, parents.slice(1), base)
    .filter((commit) => commit.parents.length < 2)
    .toSorted((a, b) => a.date - b.date)
}

/** Heure d'un commit, avec sa date s'il n'est pas du jour du déploiement (heure de Paris). */
export function commitTime(ms: number, deployedAt: number): string {
  return formatDate(ms) === formatDate(deployedAt) ? formatTime(ms) : formatDateTime(ms)
}
