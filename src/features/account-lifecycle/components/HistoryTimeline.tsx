import { BadgeCheck, Ban, CalendarClock, CalendarX, Lock, Pause, Play, Send, UserCheck, type LucideIcon } from 'lucide-react'
import { formatDateTime } from '../format.ts'
import { formatRelativeTime } from '../relative-time.ts'
import shared from '../shared.module.css'
import type { AccountStatus, HistoryEntry, StaffMember } from '../types.ts'
import { Avatar } from './Avatar.tsx'
import styles from './HistoryTimeline.module.css'

export interface HistoryTimelineProps {
  readonly history: readonly HistoryEntry[]
  /** Instant présent, horloge de démo comprise : sans lui, chaque entrée garde sa date complète. */
  readonly now?: number
  /** Équipe du QG et auteur de la demande, pour nommer qui a agi ; à défaut, l'entrée donne le rôle. */
  readonly staff?: readonly StaffMember[]
  readonly memberName?: string
}

/** Statut d'arrivée, ou l'un des deux retours en arrière que ce statut seul ne distingue pas. */
type Moment = AccountStatus | 'resumed' | 'closure_cancelled'

type Tone = 'neutral' | 'positive' | 'warning' | 'danger'

const MOMENTS: Readonly<Record<Moment, { readonly Icon: LucideIcon; readonly title: string; readonly tone: Tone }>> = {
  submitted: { Icon: Send, title: 'Demande déposée', tone: 'neutral' },
  in_review: { Icon: UserCheck, title: 'Prise en charge par le QG', tone: 'neutral' },
  paused: { Icon: Pause, title: 'Examen mis en pause', tone: 'warning' },
  resumed: { Icon: Play, title: 'Examen repris', tone: 'neutral' },
  active: { Icon: BadgeCheck, title: 'Demande validée', tone: 'positive' },
  rejected: { Icon: Ban, title: 'Demande refusée', tone: 'danger' },
  closure_scheduled: { Icon: CalendarClock, title: 'Fermeture planifiée', tone: 'warning' },
  closure_cancelled: { Icon: CalendarX, title: 'Fermeture annulée', tone: 'neutral' },
  closed: { Icon: Lock, title: 'Compte clôturé', tone: 'neutral' },
}

const PARTIES = { member: { role: 'membre', fallback: 'Membre' }, staff: { role: 'QG', fallback: 'QG' } } as const

function momentOf({ from, to }: HistoryEntry): Moment {
  if (from === 'paused' && to === 'in_review') {
    return 'resumed'
  }
  return from === 'closure_scheduled' && to === 'active' ? 'closure_cancelled' : to
}

/** Nom (initiales de l'avatar) et libellé de l'acteur : l'auteur de la demande est le membre, tout autre humain le QG. */
function describeActor(actorId: string, memberId: string | undefined, people: HistoryTimelineProps) {
  if (actorId === 'system') {
    return { name: 'Système', label: 'Système' }
  }
  const isMember = actorId === memberId
  const party = PARTIES[isMember ? 'member' : 'staff']
  const name = isMember ? people.memberName : people.staff?.find((person) => person.id === actorId)?.displayName
  return name === undefined ? { name: party.fallback, label: party.fallback } : { name, label: `${name}, ${party.role}` }
}

/** Frise chronologique de la demande : qui a fait quoi, et quand. Chaque nouvelle entrée s'y dessine. */
export function HistoryTimeline(props: HistoryTimelineProps) {
  const memberId = props.history.find((entry) => entry.from === null)?.actorId
  return (
    <ol className={styles.timeline}>
      {props.history.toSorted((a, b) => a.at - b.at).map((entry) => {
        const { Icon, title, tone } = MOMENTS[momentOf(entry)]
        const actor = describeActor(entry.actorId, memberId, props)
        const fullDate = formatDateTime(entry.at)
        return (
          <li key={entry.id} className={styles.entry} data-tone={tone}>
            <span className={styles.marker}>
              <Icon size={14} aria-hidden />
            </span>
            <p className={styles.headline}>
              {title}
              <time className={styles.time} dateTime={new Date(entry.at).toISOString()} title={fullDate}>
                {props.now === undefined ? fullDate : formatRelativeTime(entry.at, props.now)}
              </time>
            </p>
            <p className={styles.actor}>
              <Avatar id={entry.actorId} name={actor.name} decorative />
              <span className={shared.srOnly}>Par </span>
              {actor.label}
            </p>
            {entry.note === null ? null : (
              <p className={styles.reason}>
                <span className={styles.reasonLabel}>Motif : </span>
                {entry.note}
              </p>
            )}
          </li>
        )
      })}
    </ol>
  )
}
