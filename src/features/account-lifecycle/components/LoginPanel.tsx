import { ACTOR_ROLE_LABELS, STATUS_LABELS } from '../labels.ts'
import type { Account, StaffMember } from '../types.ts'
import shared from '../shared.module.css'
import styles from './LoginPanel.module.css'

interface LoginPanelProps {
  readonly staff: readonly StaffMember[]
  readonly accounts: readonly Account[]
  readonly onLogin: (userId: string) => void
  readonly onRequestAccess: () => void
}

/** Comptes de démonstration : aucun mot de passe, le choix du compte suffit à ouvrir la session. */
export function LoginPanel({ staff, accounts, onLogin, onRequestAccess }: LoginPanelProps) {
  const members = accounts.filter((account) => account.status !== 'closed')

  return (
    <section className={shared.panel}>
      <h2 className={shared.title}>Connexion</h2>
      <p className={styles.notice}>
        <strong>Mode démonstration : aucun mot de passe.</strong> Choisissez un compte de test pour l'ouvrir.
      </p>

      <div className={shared.stack}>
        <h3 className={styles.heading}>Équipe du QG</h3>
        <ul className={styles.list}>
          {staff.map((member) => (
            <li key={member.id}>
              <button type="button" className={`${shared.button} ${styles.option}`} onClick={() => onLogin(member.id)}>
                <span>{member.displayName}</span>
                <span className={shared.badge}>{ACTOR_ROLE_LABELS[member.role]}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className={shared.stack}>
        <h3 className={styles.heading}>Membres d'expédition</h3>
        <ul className={styles.list}>
          {members.map((account) => (
            <li key={account.id}>
              <button type="button" className={`${shared.button} ${styles.option}`} onClick={() => onLogin(account.id)}>
                <span>{account.request.fullName}</span>
                <span className={shared.badge}>{STATUS_LABELS[account.status]}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <button type="button" className={`${shared.button} ${shared.primary}`} onClick={onRequestAccess}>
        Demander un accès
      </button>
    </section>
  )
}
