import { useEffect, useState } from 'react'
import { AppShell } from '../../../components/AppShell.tsx'
import { formatDate } from '../../account-lifecycle/format.ts'
import { formatTime, groupByDay, parseRawMerges, parseRevision, TYPE_LABELS } from '../changelog.ts'
import type { DeployEntry } from '../changelog.ts'

type FetchFn = (url: string) => Promise<Response>

interface Journal {
  readonly entries: readonly DeployEntry[]
  readonly revision: string | null
}

type State = Journal | 'loading' | 'failed'

const PULL_URL = 'https://github.com/CapyNDI2025/NDI2026/pull/'

/** JSON d'une réponse 200, sinon `null` : un fichier absent ou illisible donne un journal vide, pas une erreur. */
function readJson(fetchFn: FetchFn, url: string): Promise<unknown> {
  return fetchFn(url).then((response) => (response.ok ? response.json().catch(() => null) : null))
}

function Deploy({ entry, live }: { readonly entry: DeployEntry; readonly live: boolean }) {
  return (
    <li aria-current={live ? 'true' : undefined}>
      <div>
        <time dateTime={new Date(entry.date).toISOString()}>{formatTime(entry.date)}</time>
        <span data-type={entry.type}>{TYPE_LABELS[entry.type]}</span>
        {entry.scope === null ? null : <span>{entry.scope}</span>}
        {entry.breaking ? <span>Rupture</span> : null}
        {live ? <span>En ligne</span> : null}
      </div>
      <p>{entry.title}</p>
      <div>
        {entry.pr === null ? null : (
          <a href={`${PULL_URL}${entry.pr}`} target="_blank" rel="noopener noreferrer">
            PR #{entry.pr} <span>(nouvel onglet)</span>
          </a>
        )}
        <code>{entry.shortSha}</code>
      </div>
    </li>
  )
}

function Deploys({ entries, revision }: Journal) {
  if (entries.length === 0) {
    return <p>Journal indisponible pour cette version : il est généré lors du build de production.</p>
  }
  return groupByDay(entries).map(({ day, entries: deploys }) => (
    <section key={day}>
      <h2>
        <time dateTime={day}>{formatDate(deploys[0].date)}</time>
      </h2>
      <ol>
        {deploys.map((entry) => (
          <Deploy key={entry.sha} entry={entry} live={entry.sha === revision} />
        ))}
      </ol>
    </section>
  ))
}

function Body({ state }: { readonly state: State }) {
  if (state === 'loading') return <output>Chargement du journal…</output>
  if (state === 'failed') return <p role="alert">Journal des déploiements injoignable : rechargez la page.</p>
  return <Deploys entries={state.entries} revision={state.revision} />
}

/** Journal des déploiements (`/log`) : `fetchFn` est injectable, la garde ignore les réponses après démontage. */
export function ChangelogPage({ fetchFn = fetch }: { readonly fetchFn?: FetchFn }) {
  const [state, setState] = useState<State>('loading')
  useEffect(() => {
    let active = true
    const settle = (next: State) => {
      if (active) setState(next)
    }
    const revision = readJson(fetchFn, '/api/health').then(parseRevision, () => null)
    Promise.all([readJson(fetchFn, '/changelog.json'), revision]).then(
      ([json, live]) => settle({ entries: parseRawMerges(json), revision: live }),
      () => settle('failed'),
    )
    return () => {
      active = false
    }
  }, [fetchFn])
  return (
    <AppShell>
      <h1>Journal des déploiements</h1>
      <p>
        Chaque fusion sur main est publiée puis déployée automatiquement : voici ce que chaque déploiement a apporté, du
        plus récent au plus ancien.
      </p>
      <Body state={state} />
    </AppShell>
  )
}
