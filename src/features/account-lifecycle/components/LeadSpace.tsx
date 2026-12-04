import { useState } from 'react'
import type { ReactNode, Ref } from 'react'
import { formatDate } from '../format.ts'
import { EXPEDITION_ROLE_LABELS, STATUS_LABELS } from '../labels.ts'
import { leadView } from '../lead-view.ts'
import type { TeamMember } from '../lead-view.ts'
import { availableEvents } from '../machine.ts'
import { closureCountdown, earliestClosureDate } from '../schedule.ts'
import shared from '../shared.module.css'
import type { Account, LifecycleEvent, Notification, StaffMember } from '../types.ts'
import { ClosurePanel } from './ClosurePanel.tsx'
import { Inbox } from './Inbox.tsx'
import styles from './LeadSpace.module.css'

interface LeadSpaceProps {
  /** Reçoit le focus quand le conteneur le demande (ouverture de l'espace). */
  readonly titleRef?: Ref<HTMLHeadingElement>
  readonly staffMember: StaffMember
  readonly accounts: readonly Account[]
  readonly now: number
  readonly inbox: readonly Notification[]
  /** Une action est en cours : les boutons d'action sont désactivés. */
  readonly busy?: boolean
  readonly onAction: (accountId: string, event: LifecycleEvent) => void
}

interface SectionProps {
  readonly id: string
  readonly title: string
  readonly count: number
  /** Message affiché quand la liste est vide. */
  readonly empty: string
  readonly wide?: boolean
  readonly children: ReactNode
}

function Section({ id, title, count, empty, wide, children }: SectionProps) {
  return (
    <section aria-labelledby={id} className={`${shared.panel} ${wide ? styles.wide : ''}`}>
      <h2 id={id} className={shared.title}>
        {title} <span className={shared.badge}>{count}</span>
      </h2>
      {count > 0 ? <ul className={shared.list}>{children}</ul> : <p className={shared.muted}>{empty}</p>}
    </section>
  )
}

function Row({ account, children }: { readonly account: Account; readonly children: ReactNode }) {
  return (
    <li className={styles.item}>
      <span className={styles.name}>{account.request.fullName}</span>
      {children}
    </li>
  )
}

interface TeamRowProps {
  readonly member: TeamMember
  readonly open: boolean
  readonly onToggle: () => void
  /** Panneau de départ du membre, affiché sous sa ligne quand elle est ouverte. */
  readonly children: ReactNode
}

function TeamRow({ member: { account, done, total }, open, onToggle, children }: TeamRowProps) {
  const name = account.request.fullName
  return (
    <Row account={account}>
      <span className={shared.badge}>{STATUS_LABELS[account.status]}</span>
      <span className={styles.progress}>
        <progress className={styles.bar} max={total} value={done} aria-label={`Prise en main de ${name}`} />
        {done} sur {total}
      </span>
      <button type="button" className={shared.button} aria-expanded={open} onClick={onToggle}>
        Gérer le départ <span className={shared.srOnly}>({name})</span>
      </button>
      {open && <div className={styles.detail}>{children}</div>}
    </Row>
  )
}

/** Espace du chef de mission : son équipe, les arrivées, les départs, les relances et ses notifications. */
export function LeadSpace({ titleRef, staffMember, accounts, now, inbox, busy, onAction }: LeadSpaceProps) {
  const [openId, setOpenId] = useState<string | null>(null)
  const { team, arrivals, departures, nudges } = leadView(accounts, now)
  const actor = { id: staffMember.id, role: staffMember.role }
  return (
    <div className={shared.stack}>
      <h2 className={shared.title} ref={titleRef} tabIndex={-1}>Espace de mission</h2>
      <p className={shared.muted}>Arrivées, prise en main et départs de votre équipe, en un coup d’œil.</p>
      <div className={styles.grid}>
        <Section id="lead-team" title="Mon équipe" count={team.length} empty="Aucun membre actif" wide>
          {team.map((member) => {
            const { account } = member
            const open = account.id === openId
            return (
              <TeamRow key={account.id} member={member} open={open} onToggle={() => setOpenId(open ? null : account.id)}>
                <ClosurePanel account={account} canManage={availableEvents(account, actor).length > 0} busy={busy}
                  now={now} earliestDate={earliestClosureDate(now)} countdown={closureCountdown(account, now)}
                  onSchedule={(closeAt, retention) => onAction(account.id, { type: 'schedule_closure', closeAt, retention })}
                  onCancel={() => onAction(account.id, { type: 'cancel_closure' })} />
              </TeamRow>
            )
          })}
        </Section>
        <Section id="lead-arrivals" title="Arrivées en cours" count={arrivals.length} empty="Aucune demande en cours">
          {arrivals.map((account) => (
            <Row key={account.id} account={account}>
              <span className={shared.badge}>{STATUS_LABELS[account.status]}</span>
              <span className={shared.muted}>
                {EXPEDITION_ROLE_LABELS[account.request.expeditionRole]}, demande du {formatDate(account.createdAt)}
              </span>
            </Row>
          ))}
        </Section>
        <Section id="lead-departures" title="Départs à venir" count={departures.length} empty="Aucun départ programmé">
          {departures.map(({ account, closeAt, countdown, reminderSent }) => (
            <Row key={account.id} account={account}>
              {reminderSent && <span className={shared.badge}>Rappel envoyé</span>}
              <span className={shared.muted}>Fermeture le {formatDate(closeAt)}</span>
              <span className={styles.countdown}>
                <span className={shared.srOnly}>Temps restant :</span> {countdown}
              </span>
            </Row>
          ))}
        </Section>
        <Section id="lead-nudges" title="À relancer" count={nudges.length} empty="Personne à relancer">
          {nudges.map(({ member: { account, done, total }, idleDays }) => (
            <Row key={account.id} account={account}>
              <span className={shared.muted}>
                Prise en main : {done} sur {total}, compte actif depuis {idleDays} jours
              </span>
            </Row>
          ))}
        </Section>
        <Inbox notifications={inbox} />
      </div>
    </div>
  )
}
