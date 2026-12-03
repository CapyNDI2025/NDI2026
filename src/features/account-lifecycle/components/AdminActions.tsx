import { useRef, useState, type RefObject } from 'react'
import { EVENT_LABELS } from '../labels.ts'
import type { Account, LifecycleEvent, LifecycleEventType } from '../types.ts'
import shared from '../shared.module.css'
import { ReasonForm } from './ReasonForm.tsx'

type ReviewEventType = 'start_review' | 'pause' | 'resume' | 'approve' | 'reject'
type ReasonEventType = 'pause' | 'reject'

const REVIEW_EVENTS: readonly ReviewEventType[] = ['start_review', 'pause', 'resume', 'approve', 'reject']

const REASON_FIELD_LABELS: Readonly<Record<ReasonEventType, string>> = {
  pause: 'Motif de la mise en pause',
  reject: 'Motif du refus',
}

interface AdminActionsProps {
  readonly account: Account
  readonly available: readonly LifecycleEventType[]
  /** Une action est en cours : les boutons sont désactivés. */
  readonly busy?: boolean
  /** Reçoit le focus après une action : la section disparaît quand plus aucune action n'est possible. */
  readonly focusAfterAction: RefObject<HTMLElement | null>
  /** Renvoie `true` si l'action a abouti : le formulaire de motif ne se ferme qu'à ce moment-là. */
  readonly onAction: (event: LifecycleEvent) => Promise<boolean>
}

interface PendingReason {
  readonly accountId: string
  readonly type: ReasonEventType
}

function isReasonEvent(type: ReviewEventType): type is ReasonEventType {
  return type === 'pause' || type === 'reject'
}

interface ActionButtonsProps {
  readonly types: readonly ReviewEventType[]
  readonly openType: ReasonEventType | null
  readonly busy?: boolean
  readonly triggers: RefObject<Partial<Record<ReviewEventType, HTMLButtonElement | null>>>
  readonly onClick: (type: ReviewEventType) => void
}

function ActionButtons({ types, openType, busy, triggers, onClick }: ActionButtonsProps) {
  return (
    <div className={shared.row}>
      {types.map((type) => (
        <button
          key={type}
          ref={(node) => {
            triggers.current[type] = node
          }}
          type="button"
          className={`${shared.button} ${type === 'approve' ? shared.primary : ''}`}
          aria-expanded={isReasonEvent(type) ? openType === type : undefined}
          disabled={busy}
          onClick={() => onClick(type)}
        >
          {EVENT_LABELS[type]}
        </button>
      ))}
    </div>
  )
}

function useReviewActions(
  account: Account,
  onAction: AdminActionsProps['onAction'],
  focusAfterAction: AdminActionsProps['focusAfterAction'],
) {
  const [pending, setPending] = useState<PendingReason | null>(null)
  const triggers = useRef<Partial<Record<ReviewEventType, HTMLButtonElement | null>>>({})
  const openType = pending?.accountId === account.id ? pending.type : null

  function handleClick(type: ReviewEventType) {
    if (isReasonEvent(type)) {
      setPending({ accountId: account.id, type })
      return
    }
    void onAction({ type })
    focusAfterAction.current?.focus()
  }

  function cancel(type: ReasonEventType) {
    setPending(null)
    triggers.current[type]?.focus()
  }

  /** En cas d'échec, le formulaire reste ouvert avec le motif saisi. */
  async function confirm(type: ReasonEventType, reason: string) {
    if (await onAction({ type, reason })) {
      setPending(null)
      focusAfterAction.current?.focus()
    }
  }

  return { triggers, openType, handleClick, cancel, confirm }
}

export function AdminActions({ account, available, busy, focusAfterAction, onAction }: AdminActionsProps) {
  const { triggers, openType, handleClick, cancel, confirm } = useReviewActions(account, onAction, focusAfterAction)
  const visible = REVIEW_EVENTS.filter((type) => available.includes(type))
  if (visible.length === 0) {
    return null
  }

  return (
    <div className={shared.stack}>
      <h3 className={shared.srOnly}>Actions de revue</h3>
      <ActionButtons types={visible} openType={openType} busy={busy} triggers={triggers} onClick={handleClick} />
      {openType !== null && (
        <ReasonForm
          key={openType}
          title={REASON_FIELD_LABELS[openType]}
          busy={busy}
          onConfirm={(reason) => {
            void confirm(openType, reason)
          }}
          onCancel={() => cancel(openType)}
        />
      )}
    </div>
  )
}
