import { EXPEDITION_ROLE_LABELS, STATUS_LABELS } from '../labels.ts'
import { groupByStatus } from '../queue.ts'
import type { Account, AccountStatus } from '../types.ts'
import shared from '../shared.module.css'
import styles from './AdminQueue.module.css'

interface AdminQueueProps {
  readonly accounts: readonly Account[]
  readonly selectedId: string | null
  readonly onSelect: (id: string) => void
}

interface QueueSection {
  readonly title: string
  readonly statuses: readonly AccountStatus[]
}

const SECTIONS: readonly QueueSection[] = [
  { title: 'À traiter', statuses: ['submitted', 'in_review'] },
  { title: 'En pause', statuses: ['paused'] },
  { title: 'Comptes actifs', statuses: ['active', 'closure_scheduled'] },
  { title: 'Archivés', statuses: ['rejected', 'closed'] },
]

export function AdminQueue({ accounts, selectedId, onSelect }: AdminQueueProps) {
  const groups = groupByStatus(accounts)

  return (
    <div className={shared.stack}>
      {SECTIONS.map(({ title, statuses }) => {
        const items = statuses
          .flatMap((status) => groups[status])
          .toSorted((a, b) => b.updatedAt - a.updatedAt)
        return (
          <section key={title} className={shared.panel} aria-labelledby={`queue-${statuses[0]}`}>
            <h3 id={`queue-${statuses[0]}`} className={shared.title}>
              {title} <span className={shared.badge}>{items.length}</span>
            </h3>
            {items.length === 0 ? (
              <p className={shared.muted}>Rien ici</p>
            ) : (
              <ul className={shared.list}>
                {items.map((account) => (
                  <li key={account.id}>
                    <button
                      type="button"
                      className={`${shared.option} ${styles.item}`}
                      aria-pressed={account.id === selectedId}
                      onClick={() => onSelect(account.id)}
                    >
                      <span className={styles.name}>{account.request.fullName}</span>
                      <span className={styles.handle}>{account.login ?? account.request.email}</span>
                      <span className={shared.muted}>
                        {EXPEDITION_ROLE_LABELS[account.request.expeditionRole]}
                      </span>
                      <span className={shared.badge}>{STATUS_LABELS[account.status]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
