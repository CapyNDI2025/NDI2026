import { useEffect, useRef, useState } from 'react'
import type { Ref } from 'react'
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
import { HqDashboard } from './HqDashboard.tsx'
import { Inbox } from './Inbox.tsx'
import { StatusTracker } from './StatusTracker.tsx'
import styles from './HqSpace.module.css'

interface HqSpaceProps {
  /** Reçoit le focus quand le conteneur le demande (ouverture de l'espace). */
  readonly titleRef?: Ref<HTMLHeadingElement>
  readonly staffMember: StaffMember
  readonly accounts: readonly Account[]
  readonly now: number
  readonly inbox: readonly Notification[]
  /** Une action est en cours : les boutons d'action sont désactivés. */
  readonly busy?: boolean
  /** Renvoie `true` si l'action a abouti. */
  readonly onAction: (accountId: string, event: LifecycleEvent) => Promise<boolean>
  readonly onAdvanceClock: (ms: number) => void
  readonly onResetClock: () => void
  /** Remise à zéro de la démo, confirmée dans l'horloge : renvoie `true` si elle a abouti. */
  readonly onResetDemo: () => Promise<boolean>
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
  titleRef,
  staffMember,
  accounts,
  now,
  inbox,
  busy,
  onAction,
  onAdvanceClock,
  onResetClock,
  onResetDemo,
}: HqSpaceProps) {
  const [pickedId, setPickedId] = useState<string | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const focusPending = useRef(false)
  const selectedId = pickedId ?? firstToProcess(accounts)
  const selected = accounts.find((account) => account.id === selectedId) ?? null
  const [seenId, setSeenId] = useState<string | null>(null)
  if (selected !== null && selected.id !== seenId) {
    setSeenId(selected.id)
  }

  useEffect(() => {
    if (focusPending.current) {
      focusPending.current = false
      headingRef.current?.focus()
    }
  })

  function handleSelect(id: string) {
    focusPending.current = true
    setPickedId(id)
  }
  const actor = { id: staffMember.id, role: staffMember.role }

  return (
    <div className={shared.stack}>
      <h2 className={shared.title} ref={titleRef} tabIndex={-1}>
        Espace QG
      </h2>
      <HqDashboard accounts={accounts} notifications={inbox} now={now} />
      <div className={styles.layout}>
        <section aria-label="File des demandes">
          <AdminQueue accounts={accounts} selectedId={selected?.id ?? null} onSelect={handleSelect} now={now} />
        </section>
        <section className={shared.stack} aria-label="Fiche de la demande">
          <output className={shared.muted}>
            {selected === null && seenId !== null ? "La demande n'est plus disponible" : ''}
          </output>
          {selected === null ? (
            <p className={shared.muted}>Sélectionnez une demande dans la file</p>
          ) : (
            <>
              <header className={shared.row}>
                <h2 className={shared.title} ref={headingRef} tabIndex={-1}>
                  {selected.request.fullName}
                </h2>
                <span className={shared.badge}>{STATUS_LABELS[selected.status]}</span>
              </header>
              <RequestDetails account={selected} />
              <StatusTracker
                view={trackerView(selected)}
                history={selected.history}
                label={`Suivi de la demande de ${selected.request.fullName}`}
              />
              <AdminActions
                account={selected}
                available={availableEvents(selected, actor)}
                busy={busy}
                focusAfterAction={headingRef}
                onAction={(event) => onAction(selected.id, event)}
              />
              <ClosurePanel
                account={selected}
                now={now}
                canManage
                busy={busy}
                earliestDate={earliestClosureDate(now)}
                countdown={closureCountdown(selected, now)}
                onSchedule={(closeAt, retention) => {
                  void onAction(selected.id, { type: 'schedule_closure', closeAt, retention })
                }}
                onCancel={() => {
                  void onAction(selected.id, { type: 'cancel_closure' })
                }}
              />
            </>
          )}
        </section>
        <section className={shared.stack} aria-label="Outils du QG">
          {staffMember.role === 'admin' && (
            <DemoClock now={now} onAdvance={onAdvanceClock} onReset={onResetClock} onResetDemo={onResetDemo} />
          )}
          <Inbox notifications={inbox} />
        </section>
      </div>
    </div>
  )
}
