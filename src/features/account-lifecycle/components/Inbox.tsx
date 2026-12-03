import { formatDateTime } from '../format.ts'
import type { Notification } from '../types.ts'
import shared from '../shared.module.css'
import styles from './Inbox.module.css'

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
}

export function Inbox({ notifications }: InboxProps) {
  return (
    <section className={shared.panel}>
      <h2 className={shared.title}>
        Boîte de réception <span className={shared.badge}>{notifications.length}</span>
      </h2>

      {notifications.length === 0 ? (
        <p className={shared.muted}>Aucun message</p>
      ) : (
        <ul className={`${shared.list} ${styles.list}`}>
          {notifications.map((notification) => (
            <li key={notification.id} className={styles.item}>
              <details>
                <summary className={styles.summary}>
                  <span className={styles.subject}>{notification.subject}</span>
                  <time className={styles.date} dateTime={new Date(notification.at).toISOString()}>
                    {formatDateTime(notification.at)}
                  </time>
                </summary>
                <div className={styles.body}>
                  {keyLines(notification.id, notification.lines).map((line) => (
                    <p key={line.key}>{line.text}</p>
                  ))}
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
