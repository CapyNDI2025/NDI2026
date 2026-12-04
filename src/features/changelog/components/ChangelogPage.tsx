import { useEffect, useState } from 'react'
import { AppShell } from '../../../components/AppShell.tsx'
import { ComfortScope } from '../../comfort/ComfortScope.tsx'
import { ComfortToggle } from '../../comfort/ComfortToggle.tsx'
import { useComfortMode } from '../../comfort/useComfortMode.ts'
import { formatDate } from '../../account-lifecycle/format.ts'
import shared from '../../account-lifecycle/shared.module.css'
import cockpit from '../../cockpit/CockpitHome.module.css'
import { formatTime, groupByDay, parseRawMerges, parseRevision, TYPE_LABELS } from '../changelog.ts'
import type { ChangeType, DeployEntry } from '../changelog.ts'
import { commitsOf, commitTime, parseRawCommits } from '../commits.ts'
import type { CommitGraph } from '../commits.ts'
import { parsePulls } from '../description.ts'
import { filterEntries, parseTypes, shownMessage, toggleType, typeCounts, withTypes } from '../filter.ts'
import styles from './ChangelogPage.module.css'
import { TypeFilter } from './TypeFilter.tsx'

type FetchFn = (url: string) => Promise<Response>

interface Journal {
  readonly entries: readonly DeployEntry[]
  readonly revision: string | null
  readonly graph: CommitGraph
  readonly descriptions: ReadonlyMap<number, string>
}

type State = Journal | 'loading' | 'failed'

const PULL_URL = 'https://github.com/CapyNDI2025/NDI2026/pull/'
const BADGE = `${shared.badge} ${styles.badge}`

/** JSON d'une réponse 200, sinon `null` : un fichier absent ou illisible donne un journal vide, pas une erreur. */
function readJson(fetchFn: FetchFn, url: string): Promise<unknown> {
  return fetchFn(url).then((response) => (response.ok ? response.json().catch(() => null) : null))
}

/** Donnée facultative : injoignable, elle est lue comme absente et la page se contente des titres. */
function readOptional<T>(fetchFn: FetchFn, url: string, parse: (json: unknown) => T): Promise<T> {
  return readJson(fetchFn, url).then(parse, () => parse(null))
}

function Deploy({ entry, journal }: { readonly entry: DeployEntry; readonly journal: Journal }) {
  const live = entry.sha === journal.revision
  const description = entry.pr === null ? undefined : journal.descriptions.get(entry.pr)
  const commits = commitsOf(journal.graph, entry.sha)
  return (
    <li className={`${shared.panel} ${styles.entry}`} aria-current={live ? 'true' : undefined}>
      <div className={shared.row}>
        <time dateTime={new Date(entry.date).toISOString()}>{formatTime(entry.date)}</time>
        <span className={`${BADGE} ${styles.type}`} data-type={entry.type}>{TYPE_LABELS[entry.type]}</span>
        {entry.scope === null ? null : <span className={shared.muted}>{entry.scope}</span>}
        {entry.breaking ? <span className={BADGE}>Rupture</span> : null}
        {live ? <span className={`${BADGE} ${styles.live}`}>En ligne</span> : null}
      </div>
      <p className={styles.title}>{entry.title}</p>
      {description === undefined ? null : <p className={shared.muted}>{description}</p>}
      {commits.length === 0 ? null : (
        <details className={styles.commits}>
          <summary>{commits.length > 1 ? `${commits.length} commits` : '1 commit'}</summary>
          <ol className={shared.list}>
            {commits.map((commit) => (
              <li key={commit.sha} className={shared.row}>
                <time dateTime={new Date(commit.date).toISOString()}>{commitTime(commit.date, entry.date)}</time>
                <span>{commit.subject}</span>
                <code className={shared.muted}>{commit.shortSha}</code>
              </li>
            ))}
          </ol>
        </details>
      )}
      <div className={`${shared.row} ${shared.muted}`}>
        {entry.pr === null ? null : (
          <a className={styles.link} href={`${PULL_URL}${entry.pr}`} target="_blank" rel="noopener noreferrer">
            PR #{entry.pr} <span className={shared.srOnly}>(nouvel onglet)</span>
          </a>
        )}
        <code>{entry.shortSha}</code>
      </div>
    </li>
  )
}

/** Retient le filtre dans l'adresse (lien partageable) sans ajouter d'entrée à l'historique. */
function rememberTypes(selected: ReadonlySet<ChangeType>): void {
  const { pathname, search, hash } = globalThis.location
  globalThis.history.replaceState(globalThis.history.state, '', `${pathname}${withTypes(search, selected)}${hash}`)
}

function Deploys({ journal }: { readonly journal: Journal }) {
  const [selected, setSelected] = useState<ReadonlySet<ChangeType>>(() => parseTypes(globalThis.location.search))
  if (journal.entries.length === 0) {
    return <p className={shared.muted}>Journal indisponible pour cette version : il est généré lors du build de production.</p>
  }
  const choose = (next: ReadonlySet<ChangeType>) => {
    setSelected(next)
    rememberTypes(next)
  }
  const visible = filterEntries(journal.entries, selected)
  return (
    <>
      <div className={styles.toolbar}>
        <TypeFilter
          counts={typeCounts(journal.entries)}
          selected={selected}
          onToggle={(type) => choose(toggleType(selected, type))}
          onReset={() => choose(new Set())}
        />
        <p className={`${shared.muted} ${styles.count}`} aria-live="polite">{shownMessage(visible.length)}</p>
      </div>
      {groupByDay(visible).map(({ day, entries: deploys }) => (
        <section key={day} className={styles.day}>
          <h2 className={cockpit.heading}><time dateTime={day}>{formatDate(deploys[0].date)}</time></h2>
          <ol className={shared.list}>
            {deploys.map((entry) => <Deploy key={entry.sha} entry={entry} journal={journal} />)}
          </ol>
        </section>
      ))}
    </>
  )
}

function Body({ state }: { readonly state: State }) {
  if (state === 'loading') return <output className={shared.muted}>Chargement du journal…</output>
  if (state === 'failed') return <p role="alert" className={shared.error}>Journal des déploiements injoignable : rechargez la page.</p>
  return <Deploys journal={state} />
}

/** Journal des déploiements (`/log`) : `fetchFn` est injectable, la garde ignore les réponses après démontage. */
export function ChangelogPage({ fetchFn = fetch }: { readonly fetchFn?: FetchFn }) {
  const [state, setState] = useState<State>('loading')
  const comfort = useComfortMode()
  useEffect(() => {
    let active = true
    const settle = (next: State) => {
      if (active) setState(next)
    }
    Promise.all([
      readJson(fetchFn, '/changelog.json'),
      readOptional(fetchFn, '/api/health', parseRevision),
      readOptional(fetchFn, '/commits.json', parseRawCommits),
      readOptional(fetchFn, '/pulls.json', parsePulls),
    ]).then(
      ([json, revision, graph, descriptions]) => settle({ entries: parseRawMerges(json), revision, graph, descriptions }),
      () => settle('failed'),
    )
    return () => {
      active = false
    }
  }, [fetchFn])
  return (
    <div className={cockpit.theme} data-theme="cockpit">
      <AppShell current="log" headerActions={<ComfortToggle enabled={comfort.enabled} onToggle={comfort.toggle} />}>
        <ComfortScope enabled={comfort.enabled}>
          <div className={styles.page}>
            <div className={styles.intro}>
              <p className={cockpit.heading}>Défi Toyota · développez façon TPS</p>
              <h1 className={cockpit.title}>Journal des déploiements</h1>
              <p className={styles.lead}>
                Chaque fusion sur main part en production sans intervention. Ici, ce qu’elle a changé, la plus récente en haut ;
                la version en ligne est surlignée.
              </p>
            </div>
            <Body state={state} />
          </div>
        </ComfortScope>
      </AppShell>
    </div>
  )
}
