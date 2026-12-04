import { useId, useState } from 'react'
import { formatDateTime } from '../format.ts'
import { INBOX_FILTERS, countUnread, directoryNames, filterInbox, formatFullDate, markRead, readReadIds, recipientsLabel, toggled, unreadLabel } from '../inbox-view.ts'
import type { InboxFilter } from '../inbox-view.ts'
import { readSession } from '../session.ts'
import type { Account, Notification, StaffMember } from '../types.ts'
import shared from '../shared.module.css'
import styles from './Inbox.module.css'

/** `sessionStorage` n'est lu qu'à l'appel : un accès refusé est absorbé par `session.ts` et `inbox-view.ts`. */
const tabStorage: Pick<Storage, 'getItem' | 'setItem'> = {
  getItem: (key) => window.sessionStorage.getItem(key),
  setItem: (key, value) => window.sessionStorage.setItem(key, value),
}

interface KeyedLine {
  readonly key: string
  readonly text: string
}

/** Clé stable par ligne : identifiant du message + texte + rang parmi les lignes identiques. */
function keyLines(notificationId: string, lines: readonly string[]): readonly KeyedLine[] {
  const occurrences = new Map<string, number>()
  return lines.map((text) => {
    const occurrence = (occurrences.get(text) ?? 0) + 1
    occurrences.set(text, occurrence)
    return { key: `${notificationId}:${text}:${occurrence}`, text }
  })
}

interface InboxProps {
  /** Messages déjà filtrés pour le destinataire et triés. */
  readonly notifications: readonly Notification[]
  /** Lecteur (état lu, « vous ») ; par défaut l'utilisateur de la session de l'onglet. */
  readonly viewerId?: string
  /** Annuaire qui nomme les destinataires ; sans lui, « À : » dit « vous » et compte les autres. */
  readonly staff?: readonly StaffMember[]
  readonly accounts?: readonly Account[]
}

interface MessageProps {
  readonly notification: Notification
  readonly to: string
  readonly open: boolean
  readonly unread: boolean
  readonly onToggle: () => void
}

/** En-tête « Libellé : valeur » : la valeur ne forme jamais seule le texte d'un élément, le sujet reste unique. */
const field = (label: string, value: string) => (
  <p>
    <span className={styles.label}>{label}</span> : {value}
  </p>
)

function Message({ notification, to, open, unread, onToggle }: MessageProps) {
  const panelId = useId()
  return (
    <li className={styles.item}>
      <button type="button" className={styles.summary} aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
        {unread && <span className={styles.dot}><span className={shared.srOnly}>Non lu : </span></span>}
        <span className={unread ? `${styles.subject} ${styles.unread}` : styles.subject}>{notification.subject}</span>
        <time className={styles.date} dateTime={new Date(notification.at).toISOString()}>
          {formatDateTime(notification.at)}
        </time>
      </button>
      <div id={panelId} className={styles.panel} inert={!open}>
        <div className={styles.body}>
          <div className={styles.headers}>
            {field('De', "QG de l'expédition")}
            {field('À', to)}
            {field('Objet', notification.subject)}
            {field('Date', formatFullDate(notification.at))}
          </div>
          {keyLines(notification.id, notification.lines).map((line) => (
            <p key={line.key}>{line.text}</p>
          ))}
        </div>
      </div>
    </li>
  )
}

function Filters({ value, onChange }: { readonly value: InboxFilter; readonly onChange: (filter: InboxFilter) => void }) {
  return (
    <fieldset className={`${shared.row} ${styles.filters}`} aria-label="Filtrer les messages">
      {INBOX_FILTERS.map((option) => (
        <button key={option.id} type="button" className={`${shared.button} ${styles.chip}`}
          aria-pressed={value === option.id} onClick={() => onChange(option.id)}>
          {option.label}
        </button>
      ))}
    </fieldset>
  )
}

export function Inbox({ notifications, viewerId, staff, accounts }: InboxProps) {
  const viewer = viewerId ?? readSession(tabStorage)?.userId ?? ''
  const [read, setRead] = useState(() => readReadIds(tabStorage, viewer))
  const [{ filter, open }, setView] = useState<{ readonly filter: InboxFilter; readonly open: ReadonlySet<string> }>({ filter: 'all', open: new Set() })
  const mark = (ids: readonly string[]) => setRead(markRead(tabStorage, viewer, read, ids))
  const unread = countUnread(notifications, read)
  const shown = filterInbox(notifications, filter, { read, open })
  const names = directoryNames(staff, accounts)
  const toggle = (id: string) => {
    setView({ filter, open: toggled(open, id) })
    if (!open.has(id)) mark([id])
  }
  return (
    <section className={shared.panel}>
      <div className={shared.row}>
        <h2 className={shared.title} data-shortcut="inbox">
          Boîte de réception <span className={shared.badge}>{notifications.length}</span>
        </h2>
        <p className={`${shared.muted} ${styles.counter}`} aria-live="polite">{unreadLabel(unread)}</p>
        <button type="button" className={`${shared.button} ${styles.chip}`}
          onClick={() => mark(notifications.map(({ id }) => id))}>
          Tout marquer comme lu
        </button>
      </div>
      <Filters value={filter} onChange={(next) => setView({ filter: next, open: new Set() })} />

      {shown.length === 0 ? (
        <p className={shared.muted}>Aucun message</p>
      ) : (
        <ul className={`${shared.list} ${styles.list}`}>
          {shown.map((notification) => (
            <Message key={notification.id} notification={notification} to={recipientsLabel(notification.to, names, viewer)}
              open={open.has(notification.id)} unread={!read.has(notification.id)} onToggle={() => toggle(notification.id)} />
          ))}
        </ul>
      )}
    </section>
  )
}
