import { useId, useState } from 'react'
import { EXPEDITION_ROLE_LABELS, STATUS_LABELS } from '../labels.ts'
import { groupByStatus } from '../queue.ts'
import {
  SORT_LABELS,
  type SortMode,
  matchesQuery,
  resultsLabel,
  sortAccounts,
  waitingInfo,
} from '../queue-filters.ts'
import type { Account, AccountStatus } from '../types.ts'
import { handleLabel } from '../handle.ts'
import shared from '../shared.module.css'
import styles from './AdminQueue.module.css'

interface AdminQueueProps {
  readonly accounts: readonly Account[]
  readonly selectedId: string | null
  readonly onSelect: (id: string) => void
  /** Instant de référence de l'ancienneté (horloge de démo) ; l'heure d'affichage par défaut. */
  readonly now?: number
}

interface QueueSection {
  readonly title: string
  readonly statuses: readonly AccountStatus[]
  /** Phrase affichée quand la section n'a aucune ligne visible. */
  readonly empty: string
}

const SECTIONS: readonly QueueSection[] = [
  { title: 'À traiter', statuses: ['submitted', 'in_review'], empty: 'Aucune demande en attente de validation.' },
  { title: 'En pause', statuses: ['paused'], empty: 'Aucune demande en pause.' },
  { title: 'Comptes actifs', statuses: ['active', 'closure_scheduled'], empty: 'Aucun compte actif sur le terrain.' },
  { title: 'Archivés', statuses: ['rejected', 'closed'], empty: 'Aucun compte refusé ou fermé.' },
]

export function AdminQueue({ accounts, selectedId, onSelect, now }: AdminQueueProps) {
  const [mountedAt] = useState(Date.now)
  const reference = now ?? mountedAt
  const [query, setQuery] = useState('')
  const [sortMode, setSortMode] = useState<SortMode>('oldest')
  const searchId = useId()
  const sortId = useId()
  const groups = groupByStatus(accounts)
  const sections = SECTIONS.map(({ title, statuses, empty }) => {
    const items = sortAccounts(
      statuses.flatMap((status) => groups[status]).toSorted((a, b) => b.updatedAt - a.updatedAt),
      sortMode,
    ).map((account) => ({ account, visible: matchesQuery(account, query) }))
    return { title, statuses, empty, items, shown: items.filter((item) => item.visible).length }
  })
  const total = sections.reduce((sum, section) => sum + section.shown, 0)

  return (
    <div className={shared.stack}>
      <div className={`${shared.panel} ${styles.tools}`}>
        <div className={shared.field}>
          <label className={shared.label} htmlFor={searchId}>
            Rechercher une demande (nom, e-mail ou identifiant)
          </label>
          <input
            id={searchId}
            type="search"
            className={shared.input}
            autoComplete="off"
            data-shortcut="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className={shared.field}>
          <label className={shared.label} htmlFor={sortId}>
            Trier par
          </label>
          <select
            id={sortId}
            className={shared.input}
            value={sortMode}
            onChange={(event) => setSortMode(event.target.value as SortMode)}
          >
            {Object.entries(SORT_LABELS).map(([mode, label]) => (
              <option key={mode} value={mode}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <p className={shared.muted} aria-live="polite">
          {resultsLabel(total)}
        </p>
        {total === 0 && <p className={shared.muted}>Aucune demande ne correspond à votre recherche.</p>}
      </div>
      {sections.map(({ title, statuses, empty, items, shown }) => (
          <section key={title} className={`${shared.panel} ${styles.section}`} aria-labelledby={`queue-${statuses[0]}`}>
            <h3 id={`queue-${statuses[0]}`} className={shared.title}>
              {title} <span className={shared.badge}>{shown}</span>
            </h3>
            {shown === 0 && <p className={shared.muted}>{empty}</p>}
            {items.length > 0 && (
              <ul className={`${shared.list} ${styles.list}`}>
                {items.map(({ account, visible }) => {
                  const waiting = waitingInfo(account, reference)
                  return (
                    <li
                      key={account.id}
                      className={`${styles.row} ${visible ? '' : styles.rowOut}`}
                      aria-hidden={visible ? undefined : true}
                      inert={!visible}
                    >
                      <div className={styles.rowInner}>
                        <button
                          type="button"
                          className={`${shared.option} ${styles.item}`}
                          aria-pressed={account.id === selectedId}
                          onClick={() => onSelect(account.id)}
                        >
                          <span className={styles.name}>{account.request.fullName}</span>
                          <span className={styles.handle}>{handleLabel(account)}</span>
                          <span className={shared.muted}>
                            {EXPEDITION_ROLE_LABELS[account.request.expeditionRole]}
                          </span>
                          <span className={shared.badge}>{STATUS_LABELS[account.status]}</span>
                          {waiting && (
                            <span className={`${shared.badge} ${styles.sla}`} data-level={waiting.level}>
                              {waiting.text}
                            </span>
                          )}
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
      ))}
    </div>
  )
}
