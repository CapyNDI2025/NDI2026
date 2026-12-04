import { AppLink } from '../../../components/AppLink.tsx'
import { navigateTo } from '../../../lib/navigation.ts'
import { Avatar } from '../components/Avatar.tsx'
import { STATUS_LABELS } from '../labels.ts'
import type { AccountStatus } from '../types.ts'
import { useCurrentAccount } from './useCurrentAccount.ts'
import type { CurrentAccount, CurrentAccountOptions } from './useCurrentAccount.ts'
import { toCockpitVisitor } from './visitor.ts'
import type { SignedInUser } from './visitor.ts'
import styles from './IdentityBadge.module.css'

type Tone = 'ok' | 'info' | 'warn' | 'stop'

const ACCOUNT_PATH = '/acces'

/** Teinte de la pastille : elle double le texte du statut, elle ne le remplace jamais. */
const STATUS_TONES: Readonly<Record<AccountStatus, Tone>> = {
  submitted: 'info', in_review: 'info', paused: 'warn', closure_scheduled: 'warn', active: 'ok', rejected: 'stop', closed: 'stop',
}

function statusOf(user: SignedInUser): { readonly label: string; readonly tone: Tone } {
  if ('role' in user) return { label: 'En service', tone: 'ok' }
  return { label: STATUS_LABELS[user.status], tone: STATUS_TONES[user.status] }
}

/** Qui est connecté dans l'onglet : avatar, nom, rôle, statut et lien vers son compte ; sinon, un lien de connexion. */
export function IdentityBadge({ account, loading }: Readonly<CurrentAccount>) {
  if (loading) return <span className={styles.loading}>Identification…</span>
  if (account === null) {
    return <AppLink className={`${styles.link} ${styles.signIn}`} href={ACCOUNT_PATH} onNavigate={navigateTo}>Se connecter</AppLink>
  }
  const visitor = toCockpitVisitor(account)
  const status = statusOf(account)
  return (
    <section className={styles.badge} aria-label="Compte connecté">
      <Avatar id={account.id} name={visitor.displayName} decorative />
      <span className={styles.who}>
        <span>{visitor.displayName}</span>
        <span className={styles.role}>{visitor.roleLabel}</span>
      </span>
      <span className={styles.status} data-tone={status.tone}>{status.label}</span>
      <AppLink className={styles.link} href={ACCOUNT_PATH} onNavigate={navigateTo}>Mon compte</AppLink>
    </section>
  )
}

/** Badge du compte connecté, chargé par `useCurrentAccount`, dont il reprend les options. */
export function CurrentIdentity(options: Readonly<CurrentAccountOptions>) {
  return <IdentityBadge {...useCurrentAccount(options)} />
}
