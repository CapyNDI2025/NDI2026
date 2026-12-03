import { useRef, useState } from 'react'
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
  readonly onAction: (event: LifecycleEvent) => void
}

interface PendingReason {
  readonly accountId: string
  readonly type: ReasonEventType
}

function isReasonEvent(type: ReviewEventType): type is ReasonEventType {
  return type === 'pause' || type === 'reject'
}

export function AdminActions({ account, available, onAction }: AdminActionsProps) {
  const [pending, setPending] = useState<PendingReason | null>(null)
  const zone = useRef<HTMLHeadingElement>(null)
  const triggers = useRef<Partial<Record<ReviewEventType, HTMLButtonElement | null>>>({})
  const openType = pending?.accountId === account.id ? pending.type : null
  const visible = REVIEW_EVENTS.filter((type) => available.includes(type))

  function handleClick(type: ReviewEventType) {
    if (isReasonEvent(type)) {
      setPending({ accountId: account.id, type })
      return
    }
    onAction({ type })
    zone.current?.focus()
  }

  function cancel(type: ReasonEventType) {
    setPending(null)
    triggers.current[type]?.focus()
  }

  function confirm(type: ReasonEventType, reason: string) {
    setPending(null)
    onAction({ type, reason })
    zone.current?.focus()
  }

  return (
    <div className={shared.stack}>
      <h3 ref={zone} className={shared.srOnly} tabIndex={-1}>
        Actions de revue
      </h3>
      <div className={shared.row}>
        {visible.map((type) => (
          <button
            key={type}
            ref={(node) => {
              triggers.current[type] = node
            }}
            type="button"
            className={`${shared.button} ${type === 'approve' ? shared.primary : ''}`}
            aria-expanded={isReasonEvent(type) ? openType === type : undefined}
            onClick={() => handleClick(type)}
          >
            {EVENT_LABELS[type]}
          </button>
        ))}
      </div>
      {openType !== null && (
        <ReasonForm
          key={openType}
          title={REASON_FIELD_LABELS[openType]}
          onConfirm={(reason) => confirm(openType, reason)}
          onCancel={() => cancel(openType)}
        />
      )}
    </div>
  )
}
