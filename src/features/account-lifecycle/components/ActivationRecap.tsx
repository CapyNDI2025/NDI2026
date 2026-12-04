import type { ReactNode } from 'react'
import celebration from '../celebration/Celebration.module.css'
import { Celebration } from '../celebration/Celebration.tsx'
import { formatDate, isoDateToEpoch } from '../format.ts'
import { EQUIPMENT_LABELS, EXPEDITION_ROLE_LABELS } from '../labels.ts'
import { ONBOARDING_STEPS } from '../onboarding.ts'
import shared from '../shared.module.css'
import type { Account, AccountStatus } from '../types.ts'
import styles from './ActivationRecap.module.css'

interface ActivationRecapProps {
  readonly account: Account
}

interface RecapItemProps {
  readonly label: string
  readonly children: ReactNode
}

const RECAP_STATUSES: readonly AccountStatus[] = ['active', 'closure_scheduled']
const ACCESS_SUMMARY = 'Cockpit de mission, check-lists, télé-assistance'

function displayDate(iso: string): string {
  const epoch = isoDateToEpoch(iso)
  return epoch === null ? iso : formatDate(epoch)
}

function RecapItem({ label, children }: RecapItemProps) {
  return (
    <div className={styles.item}>
      <dt className={shared.muted}>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function EquipmentBadges({ equipment }: { readonly equipment: Account['request']['equipment'] }) {
  if (equipment.length === 0) {
    return 'Aucun équipement déclaré'
  }
  return (
    <div className={shared.row}>
      {equipment.map((id) => (
        <span key={id} className={shared.badge}>
          {EQUIPMENT_LABELS[id]}
        </span>
      ))}
    </div>
  )
}

function RecapDetails({ account }: { readonly account: Account }) {
  const { request } = account
  return (
    <dl className={styles.list}>
      <RecapItem label="Identifiant">
        <code className={styles.login}>{account.login}</code>
      </RecapItem>
      <RecapItem label="Rôle">{EXPEDITION_ROLE_LABELS[request.expeditionRole]}</RecapItem>
      <RecapItem label="Accès">{ACCESS_SUMMARY}</RecapItem>
      <RecapItem label="Mission">
        Du {displayDate(request.missionStart)} au {displayDate(request.missionEnd)}
      </RecapItem>
      <RecapItem label="Équipement">
        <EquipmentBadges equipment={request.equipment} />
      </RecapItem>
    </dl>
  )
}

function NextSteps() {
  return (
    <div className={shared.stack}>
      <h3 className={shared.title}>Prochaines étapes</h3>
      <ol>
        {ONBOARDING_STEPS.map((step) => (
          <li key={step.id}>{step.title}</li>
        ))}
      </ol>
    </div>
  )
}

export function ActivationRecap({ account }: ActivationRecapProps) {
  if (account.login === null || !RECAP_STATUSES.includes(account.status)) {
    return null
  }
  const headingId = `recap-${account.id}`
  const fresh = account.status === 'active' && account.onboardingDone.length === 0

  return (
    <section className={`${shared.panel} ${celebration.host}`} aria-labelledby={headingId}>
      <Celebration key={account.id} accountId={account.id} createdAt={account.createdAt} fresh={fresh} />
      <h2 className={shared.title} id={headingId}>
        Votre compte est actif
      </h2>
      <RecapDetails account={account} />
      <NextSteps />
    </section>
  )
}
