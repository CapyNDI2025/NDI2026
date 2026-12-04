import type { Ref } from 'react'
import { EXPEDITION_ROLE_LABELS, STATUS_LABELS } from '../labels.ts'
import { closureCountdown, earliestClosureDate } from '../schedule.ts'
import { trackerView } from '../tracker.ts'
import type { Account, Notification, OnboardingStepId, RetentionPolicy } from '../types.ts'
import shared from '../shared.module.css'
import { ActivationRecap } from './ActivationRecap.tsx'
import { ClosurePanel } from './ClosurePanel.tsx'
import { DataExport } from './DataExport.tsx'
import { ExpeditionCard } from './ExpeditionCard.tsx'
import { Inbox } from './Inbox.tsx'
import { OnboardingGuide } from './OnboardingGuide.tsx'
import { StatusTracker } from './StatusTracker.tsx'
import styles from './MemberSpace.module.css'

interface MemberSpaceProps {
  /** Reçoit le focus quand le conteneur le demande (ouverture de l'espace). */
  readonly titleRef?: Ref<HTMLHeadingElement>
  readonly account: Account
  readonly now: number
  readonly inbox: readonly Notification[]
  /** Une action est en cours : les boutons d'action sont désactivés. */
  readonly busy?: boolean
  readonly onCompleteStep: (stepId: OnboardingStepId) => void
  readonly onScheduleClosure: (closeAt: number, retention: RetentionPolicy) => void
  readonly onCancelClosure: () => void
}

const ONBOARDING_STATUSES: readonly Account['status'][] = ['active', 'closure_scheduled']

export function MemberSpace({
  titleRef,
  account,
  now,
  inbox,
  busy,
  onCompleteStep,
  onScheduleClosure,
  onCancelClosure,
}: MemberSpaceProps) {
  const { request, status } = account
  const firstName = request.fullName.trim().split(/\s+/, 1).join('')
  const isOnboarding = ONBOARDING_STATUSES.includes(status)
  return (
    <div className={styles.layout}>
      <section className={`${shared.panel} ${styles.header}`} aria-labelledby="member-space-title">
        <h2 className={shared.title} id="member-space-title" ref={titleRef} tabIndex={-1}>
          {firstName === '' ? 'Bonjour' : `Bonjour ${firstName}`}
        </h2>
        <div className={shared.row}>
          <span className={shared.muted}>{EXPEDITION_ROLE_LABELS[request.expeditionRole]}</span>
          <span className={shared.badge}>{STATUS_LABELS[status]}</span>
        </div>
      </section>
      <div className={styles.main}>
        <StatusTracker view={trackerView(account)} history={account.history} />
        {isOnboarding && <ActivationRecap account={account} />}
        <ExpeditionCard account={account} />
        {isOnboarding && <OnboardingGuide account={account} busy={busy} onComplete={onCompleteStep} />}
        <ClosurePanel
          account={account}
          now={now}
          earliestDate={earliestClosureDate(now)}
          countdown={closureCountdown(account, now)}
          canManage={status !== 'closed'}
          busy={busy}
          onSchedule={onScheduleClosure}
          onCancel={onCancelClosure}
        />
        <DataExport account={account} inbox={inbox} now={now} />
      </div>
      <aside className={styles.side} aria-label="Notifications">
        <Inbox notifications={inbox} />
      </aside>
    </div>
  )
}
