import { EQUIPMENT_LABELS, EXPEDITION_ROLE_LABELS } from '../labels.ts'
import { formatDate, isoDateToEpoch } from '../format.ts'
import { ONBOARDING_STEPS } from '../onboarding.ts'
import shared from '../shared.module.css'
import type { Account } from '../types.ts'
import styles from './ActivationRecap.module.css'

interface ActivationRecapProps {
  readonly account: Account
}

function displayDate(iso: string): string {
  const epoch = isoDateToEpoch(iso)
  return epoch === null ? iso : formatDate(epoch)
}

export function ActivationRecap({ account }: ActivationRecapProps) {
  if (account.login === null) {
    return null
  }
  const { request } = account

  return (
    <section className={shared.panel} aria-labelledby={`recap-${account.id}`}>
      <h2 className={shared.title} id={`recap-${account.id}`}>
        Votre compte est actif
      </h2>
      <dl className={styles.list}>
        <div className={styles.item}>
          <dt className={shared.muted}>Identifiant</dt>
          <dd className={styles.login}>{account.login}</dd>
        </div>
        <div className={styles.item}>
          <dt className={shared.muted}>Rôle</dt>
          <dd>{EXPEDITION_ROLE_LABELS[request.expeditionRole]}</dd>
        </div>
        <div className={styles.item}>
          <dt className={shared.muted}>Accès</dt>
          <dd>
            Du {displayDate(request.missionStart)} au {displayDate(request.missionEnd)}
          </dd>
        </div>
        <div className={styles.item}>
          <dt className={shared.muted}>Équipement</dt>
          <dd>
            {request.equipment.length === 0 ? (
              'Aucun équipement déclaré'
            ) : (
              <ul className={styles.tags}>
                {request.equipment.map((id) => (
                  <li key={id} className={shared.badge}>
                    {EQUIPMENT_LABELS[id]}
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>
      </dl>
      <div className={shared.stack}>
        <h3 className={shared.title}>Prochaines étapes</h3>
        <ol>
          {ONBOARDING_STEPS.map((step) => (
            <li key={step.id}>{step.title}</li>
          ))}
        </ol>
      </div>
    </section>
  )
}
