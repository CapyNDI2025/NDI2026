import { useState } from 'react'
import { EQUIPMENT_LABELS, EXPEDITION_ROLE_LABELS, STATUS_LABELS } from '../labels.ts'
import { formatDate, isoDateToEpoch } from '../format.ts'
import { availableEvents } from '../machine.ts'
import { closureCountdown, earliestClosureDate } from '../schedule.ts'
import { trackerView } from '../tracker.ts'
import shared from '../shared.module.css'
import type { Account, LifecycleEvent, Notification, StaffMember } from '../types.ts'
import { AdminActions } from './AdminActions.tsx'
import { AdminQueue } from './AdminQueue.tsx'
import { ClosurePanel } from './ClosurePanel.tsx'
import { DemoClock } from './DemoClock.tsx'
import { Inbox } from './Inbox.tsx'
import { StatusTracker } from './StatusTracker.tsx'
import styles from './HqSpace.module.css'

interface HqSpaceProps {
  readonly staffMember: StaffMember
  readonly accounts: readonly Account[]
  readonly now: number
  readonly inbox: readonly Notification[]
  readonly onAction: (accountId: string, event: LifecycleEvent) => void
  readonly onAdvanceClock: (ms: number) => void
  readonly onResetClock: () => void
}

function formatMissionDate(iso: string): string {
  const epoch = isoDateToEpoch(iso)
  return epoch === null ? iso : formatDate(epoch)
}

function firstToProcess(accounts: readonly Account[]): string | null {
  return accounts.find((account) => account.status === 'submitted' || account.status === 'in_review')?.id ?? null
}

function RequestDetails({ account }: { readonly account: Account }) {
  const { request } = account
  return (
    <dl className={styles.details}>
      <dt>E-mail</dt>
      <dd>{request.email}</dd>
      <dt>Rôle</dt>
      <dd>{EXPEDITION_ROLE_LABELS[request.expeditionRole]}</dd>
      <dt>Mission</dt>
      <dd>
        du {formatMissionDate(request.missionStart)} au {formatMissionDate(request.missionEnd)}
      </dd>
      <dt>Équipement</dt>
      <dd>{request.equipment.map((id) => EQUIPMENT_LABELS[id]).join(', ') || 'Aucun'}</dd>
      <dt>Motivation</dt>
      <dd>{request.motivation}</dd>
    </dl>
  )
}

export function HqSpace({
  staffMember,
  accounts,
  now,
  inbox,
  onAction,
  onAdvanceClock,
  onResetClock,
}: HqSpaceProps) {
  const [selectedId, setSelectedId] = useState<string | null>(() => firstToProcess(accounts))
  const selected = accounts.find((account) => account.id === selectedId) ?? null
  const actor = { id: staffMember.id, role: staffMember.role }

  return (
    <div className={shared.stack}>
      <h2 className={shared.title}>Espace QG</h2>
      <div className={styles.layout}>
        <section className={styles.queue} aria-labelledby="hq-queue-title">
          <h3 id="hq-queue-title" className={shared.srOnly}>
            File des demandes
          </h3>
          <AdminQueue accounts={accounts} selectedId={selected?.id ?? null} onSelect={setSelectedId} />
        </section>
        <section className={shared.stack} aria-labelledby="hq-detail-title">
          {selected === null ? (
            <>
              <h3 id="hq-detail-title" className={shared.srOnly}>
                Fiche de la demande
              </h3>
              <p className={shared.muted}>Sélectionnez une demande dans la file</p>
            </>
          ) : (
            <>
              <header className={shared.row}>
                <h3 id="hq-detail-title" className={shared.title}>
                  {selected.request.fullName}
                </h3>
                <span className={shared.badge}>{STATUS_LABELS[selected.status]}</span>
              </header>
              <RequestDetails account={selected} />
              <StatusTracker view={trackerView(selected)} history={selected.history} />
              <AdminActions
                account={selected}
                available={availableEvents(selected, actor)}
                onAction={(event) => onAction(selected.id, event)}
              />
              <ClosurePanel
                account={selected}
                canManage
                earliestDate={earliestClosureDate(now)}
                countdown={closureCountdown(selected, now)}
                onSchedule={(closeAt, retention) =>
                  onAction(selected.id, { type: 'schedule_closure', closeAt, retention })
                }
                onCancel={() => onAction(selected.id, { type: 'cancel_closure' })}
              />
            </>
          )}
        </section>
        <section className={shared.stack} aria-labelledby="hq-side-title">
          <h3 id="hq-side-title" className={shared.srOnly}>
            Outils du QG
          </h3>
          {staffMember.role === 'admin' && (
            <DemoClock now={now} onAdvance={onAdvanceClock} onReset={onResetClock} />
          )}
          <Inbox notifications={inbox} />
        </section>
      </div>
    </div>
  )
}
