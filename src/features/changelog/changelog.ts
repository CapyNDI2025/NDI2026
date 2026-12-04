/** Merge de `main` tel que la CI l'extrait de l'historique (`public/changelog.json`). */
export interface RawMerge {
  readonly sha: string
  readonly date: string
  readonly subject: string
  readonly body: string
}

/** Libellés français des types Conventional Commits ; `other` regroupe les titres hors convention. */
export const TYPE_LABELS = {
  feat: 'Nouveauté',
  fix: 'Correctif',
  perf: 'Performance',
  refactor: 'Refonte',
  docs: 'Documentation',
  test: 'Tests',
  ci: 'Usine logicielle',
  build: 'Usine logicielle',
  chore: 'Maintenance',
  style: 'Mise en forme',
  revert: 'Retour arrière',
  other: 'Autre',
} as const

export type ChangeType = keyof typeof TYPE_LABELS

/** Un déploiement : chaque merge sur `main` est publié puis déployé automatiquement. */
export interface DeployEntry {
  readonly sha: string
  readonly shortSha: string
  readonly date: number
  readonly pr: number | null
  readonly branch: string | null
  readonly title: string
  readonly type: ChangeType
  readonly scope: string | null
  readonly breaking: boolean
}

export interface DayGroup {
  /** Jour `YYYY-MM-DD` dans le fuseau demandé. */
  readonly day: string
  readonly entries: readonly [DeployEntry, ...DeployEntry[]]
}

const PARIS = 'Europe/Paris'
const PR_PREFIX = 'Merge pull request #'
const PR_SOURCE = ' from '
const DIGITS = /^\d+$/
const SHA = /^[\da-f]{7,64}$/
const TYPE = /^[a-z]+$/
const SCOPE = /^[\w./-]+$/

const timeFormatter = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'short', timeZone: PARIS })

/** Exemple : « 03:00 » (heure de Paris). */
export function formatTime(ms: number): string {
  return timeFormatter.format(ms)
}

export function isChangeType(value: string): value is ChangeType {
  return Object.hasOwn(TYPE_LABELS, value)
}

export function isSha(value: unknown): value is string {
  return typeof value === 'string' && SHA.test(value)
}

/** Champs d'un enregistrement brut de `git log` si son sha, sa date et son sujet sont valides, sinon `null`. */
export function gitRecord(value: unknown): Readonly<Record<string, unknown>> | null {
  if (typeof value !== 'object' || value === null) return null
  const record = value as Record<string, unknown>
  const { sha, date, subject } = record
  return isSha(sha) && typeof date === 'string' && !Number.isNaN(Date.parse(date)) && typeof subject === 'string' ? record : null
}

function isRawMerge(value: unknown): value is RawMerge {
  return typeof gitRecord(value)?.body === 'string'
}

/** « Merge pull request #42 from Org/feat/x » → PR 42, branche `feat/x` ; tout autre sujet → `null`. */
function parseSubject(subject: string): Pick<DeployEntry, 'pr' | 'branch'> {
  const rest = subject.startsWith(PR_PREFIX) ? subject.slice(PR_PREFIX.length) : ''
  const at = rest.indexOf(PR_SOURCE)
  const digits = rest.slice(0, at)
  if (at === -1 || !DIGITS.test(digits)) return { pr: null, branch: null }
  const source = rest.slice(at + PR_SOURCE.length)
  const slash = source.indexOf('/')
  return { pr: Number(digits), branch: slash === -1 ? source : source.slice(slash + 1) }
}

/** `type` ou `type(scope)` d'un en-tête Conventional Commits, `null` s'il n'en est pas un. */
function parseHeader(header: string): { readonly kind: string; readonly scope: string | null } | null {
  const open = header.indexOf('(')
  if (open === -1) return TYPE.test(header) ? { kind: header, scope: null } : null
  const kind = header.slice(0, open)
  const scope = header.slice(open + 1, -1)
  return header.endsWith(')') && TYPE.test(kind) && SCOPE.test(scope) ? { kind, scope } : null
}

/** « type(scope)!: titre » ; un titre hors convention est gardé entier, de type `other`. */
function parseHeadline(line: string): Pick<DeployEntry, 'type' | 'scope' | 'breaking' | 'title'> {
  const colon = line.indexOf(': ')
  const breaking = colon > 0 && line.charAt(colon - 1) === '!'
  const header = colon === -1 ? null : parseHeader(line.slice(0, breaking ? colon - 1 : colon))
  if (header === null) return { type: 'other', scope: null, breaking: false, title: line }
  const type = isChangeType(header.kind) ? header.kind : 'other'
  return { type, scope: header.scope, breaking, title: line.slice(colon + 2).trim() }
}

function firstLine(text: string): string {
  const end = text.indexOf('\n')
  return (end === -1 ? text : text.slice(0, end)).trim()
}

/** Titre : première ligne du corps (titre de la PR), ou sujet du merge si le corps est vide. */
function toEntry(raw: RawMerge): DeployEntry {
  return {
    sha: raw.sha,
    shortSha: raw.sha.slice(0, 7),
    date: Date.parse(raw.date),
    ...parseSubject(raw.subject),
    ...parseHeadline(firstLine(raw.body) || raw.subject),
  }
}

/** Entrées valides du document ; une entrée invalide est ignorée, un document invalide donne un journal vide. */
export function parseRawMerges(json: unknown): readonly DeployEntry[] {
  return Array.isArray(json) ? json.filter(isRawMerge).map(toEntry) : []
}

/** Révision en ligne lue dans la réponse de `/api/health`, ou `null`. */
export function parseRevision(health: unknown): string | null {
  const revision = typeof health === 'object' && health !== null && 'revision' in health ? health.revision : null
  return typeof revision === 'string' ? revision : null
}

/** Déploiements groupés par jour, du plus récent au plus ancien. */
export function groupByDay(entries: readonly DeployEntry[], timeZone: string = PARIS): readonly DayGroup[] {
  const dayOf = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
  const groups = new Map<string, [DeployEntry, ...DeployEntry[]]>()
  for (const entry of entries.toSorted((a, b) => b.date - a.date)) {
    const day = dayOf.format(entry.date)
    const group = groups.get(day)
    if (group) group.push(entry)
    else groups.set(day, [entry])
  }
  return Array.from(groups, ([day, list]) => ({ day, entries: list }))
}
