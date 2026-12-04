import { Archive, BadgeCheck, BellRing, CalendarClock, CalendarX, CirclePause, CirclePlay, CircleX, MailCheck, MailPlus, ScanSearch, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { formatDateTime } from '../format.ts'
import { BROWSER_TIMERS, TOAST_DURATION_MS, dismissToast, enqueueToasts, freshNotifications, remainingAfter } from '../toasts.ts'
import type { ToastTimers } from '../toasts.ts'
import type { Notification, NotificationKind } from '../types.ts'
import shared from '../shared.module.css'
import styles from './Toaster.module.css'

/** Icône et famille de couleurs Namib (`--namib-<famille>-ink` / `-bg`) de chaque type de message. */
const KINDS: Readonly<Record<NotificationKind, readonly [LucideIcon, 'green' | 'blue' | 'amber' | 'red']>> = {
  request_received: [MailPlus, 'blue'],
  request_acknowledged: [MailCheck, 'blue'],
  review_started: [ScanSearch, 'blue'],
  request_paused: [CirclePause, 'amber'],
  request_resumed: [CirclePlay, 'blue'],
  request_rejected: [CircleX, 'red'],
  activation_recap: [BadgeCheck, 'green'],
  closure_scheduled: [CalendarClock, 'amber'],
  closure_cancelled: [CalendarX, 'green'],
  closure_reminder: [BellRing, 'amber'],
  account_closed: [Archive, 'red'],
}

/** « Voir » : focus sur le message dans la boîte de réception, repéré par son heure (`<time>`) et son sujet. */
function revealInInbox({ at, subject }: Notification): boolean {
  const stamp = new Date(at).toISOString()
  const entry = Array.from(document.querySelectorAll<HTMLElement>(`summary:has(time[datetime="${stamp}"])`))
    .find((summary) => summary.textContent.includes(subject))
  entry?.focus()
  return entry !== undefined
}

interface ToastProps {
  readonly notification: Notification
  readonly paused: boolean
  readonly timers: ToastTimers
  readonly onExpire: (id: string) => void
  readonly onClose: (id: string) => void
  readonly onView: (notification: Notification) => void
  readonly onFocus: (id: string) => void
}

function Toast({ notification, paused, timers, onExpire, onClose, onView, onFocus }: ToastProps) {
  const { id, at, subject } = notification
  const subjectId = useId()
  const remaining = useRef(TOAST_DURATION_MS)
  useEffect(() => {
    if (paused) return
    const startedAt = timers.now()
    const timer = timers.setTimeout(() => onExpire(id), remaining.current)
    return () => {
      timers.clearTimeout(timer)
      remaining.current = remainingAfter(remaining.current, timers.now() - startedAt)
    }
  }, [paused, timers, onExpire, id])
  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose(id)
  }
  const [Icon, family] = KINDS[notification.kind]
  return (
    <li className={styles.toast}>
      <span className={styles.icon} aria-hidden="true"
        style={{ color: `var(--namib-${family}-ink)`, backgroundColor: `var(--namib-${family}-bg)` }}>
        <Icon size={18} />
      </span>
      <p id={subjectId} className={styles.subject}>{subject}</p>
      <div className={styles.meta}>
        <time className={shared.muted} dateTime={new Date(at).toISOString()}>{formatDateTime(at)}</time>
        <button type="button" className={`${shared.button} ${styles.view}`} aria-describedby={subjectId}
          onClick={() => onView(notification)} onKeyDown={closeOnEscape} onFocus={() => onFocus(id)}>
          Voir
        </button>
      </div>
      <button type="button" className={`${shared.button} ${styles.close}`} aria-label="Fermer" aria-describedby={subjectId}
        onClick={() => onClose(id)} onKeyDown={closeOnEscape} onFocus={() => onFocus(id)}>
        <X size={16} aria-hidden="true" />
      </button>
    </li>
  )
}

interface ToasterProps {
  /** Toutes les notifications de l'état publié. */
  readonly notifications: readonly Notification[]
  /** Utilisateur connecté : seuls ses nouveaux messages font apparaître un toast. */
  readonly recipientId: string
  readonly timers?: ToastTimers
}

/**
 * Toasts des nouveaux messages, en bas à droite. Le décompte de toute la pile se fige au survol et au focus ;
 * une région `status` (`<output>`) invisible annonce chaque toast une seule fois (`aria-atomic="false"`).
 */
export function Toaster({ notifications, recipientId, timers = BROWSER_TIMERS }: ToasterProps) {
  const [seen, setSeen] = useState<readonly Notification[] | null>(null)
  const [toasts, setToasts] = useState<readonly Notification[]>([])
  const [hovered, setHovered] = useState(false)
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const returnFocus = useRef<Element | null>(null)
  if (seen !== notifications) {
    setSeen(notifications)
    setToasts(enqueueToasts(toasts, freshNotifications(seen, notifications, recipientId)))
  }
  const expire = useCallback((id: string) => setToasts((queue) => dismissToast(queue, id)), [])
  /**
   * Fermeture ou « Voir » : le focus revient où il était, sauf s'il est passé à la boîte de réception. Un toast
   * retiré sous le pointeur n'émet pas toujours `pointerleave` : la pause ne doit pas rester bloquée.
   */
  const remove = (id: string, revealed = false) => {
    if (!revealed && returnFocus.current instanceof HTMLElement) returnFocus.current.focus()
    setHovered(false)
    expire(id)
  }
  /** Le focus ne compte que s'il est dans un toast encore affiché (un toast évincé l'emporte avec lui). */
  const paused = hovered || toasts.some(({ id }) => id === focusedId)
  return (
    <>
      <output aria-live="polite" aria-atomic="false" className={shared.srOnly}>
        {toasts.map(({ id, subject }) => (
          <span key={id}>Nouveau message : {subject}. </span>
        ))}
      </output>
      {toasts.length > 0 && (
        <div onPointerMove={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
          onFocus={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) returnFocus.current = event.relatedTarget
          }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setFocusedId(null)
          }}>
          <ol className={styles.stack} aria-label="Nouveaux messages">
            {toasts.toReversed().map((notification) => (
              <Toast key={notification.id} notification={notification} paused={paused} timers={timers}
                onExpire={expire} onClose={remove} onFocus={setFocusedId}
                onView={(item) => remove(item.id, revealInInbox(item))} />
            ))}
          </ol>
        </div>
      )}
    </>
  )
}
