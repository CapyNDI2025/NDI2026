import type { Ref } from 'react'
import { ACTOR_ROLE_LABELS, STATUS_LABELS } from '../labels.ts'
import type { Account, StaffMember } from '../types.ts'
import { handleLabel } from '../handle.ts'
import shared from '../shared.module.css'
import styles from './LoginPanel.module.css'

interface LoginOption {
  readonly id: string
  readonly name: string
  readonly badge: string
  /** Distingue deux homonymes : identifiant du compte, sinon e-mail de la demande. */
  readonly handle?: string
}

interface LoginGroupProps {
  readonly title: string
  readonly options: readonly LoginOption[]
  readonly onLogin: (userId: string) => void
}

interface LoginPanelProps {
  /** Reçoit le focus quand le conteneur le demande (retour à la connexion). */
  readonly titleRef?: Ref<HTMLHeadingElement>
  readonly staff: readonly StaffMember[]
  readonly accounts: readonly Account[]
  readonly onLogin: (userId: string) => void
  readonly onRequestAccess: () => void
}

function LoginGroup({ title, options, onLogin }: LoginGroupProps) {
  return (
    <div className={shared.stack}>
      <h3 className={styles.heading}>{title}</h3>
      <ul className={`${shared.list} ${styles.accounts}`}>
        {options.map((option) => (
          <li key={option.id}>
            <button type="button" className={shared.option} onClick={() => onLogin(option.id)}>
              <span>{option.name}</span>
              {option.handle !== undefined && <span className={styles.handle}>{option.handle}</span>}
              <span className={shared.badge}>{option.badge}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Comptes de démonstration : aucun mot de passe, le choix du compte suffit à ouvrir la session. */
export function LoginPanel({ titleRef, staff, accounts, onLogin, onRequestAccess }: LoginPanelProps) {
  const staffOptions = staff.map((member) => ({
    id: member.id,
    name: member.displayName,
    badge: ACTOR_ROLE_LABELS[member.role],
  }))
  const memberOptions = accounts
    .filter((account) => account.status !== 'closed')
    .map((account) => ({
      id: account.id,
      name: account.request.fullName,
      handle: handleLabel(account),
      badge: STATUS_LABELS[account.status],
    }))

  return (
    <section className={`${shared.panel} ${styles.panel}`}>
      <h2 className={shared.title} ref={titleRef} tabIndex={-1}>
        Connexion
      </h2>
      <p className={styles.notice}>
        <strong>Mode démonstration : aucun mot de passe.</strong> Choisissez un compte de test pour l'ouvrir.
      </p>
      <LoginGroup title="Équipe du QG" options={staffOptions} onLogin={onLogin} />
      <LoginGroup title="Membres d'expédition" options={memberOptions} onLogin={onLogin} />
      <button type="button" className={`${shared.button} ${shared.primary}`} onClick={onRequestAccess}>
        Demander un accès
      </button>
    </section>
  )
}
