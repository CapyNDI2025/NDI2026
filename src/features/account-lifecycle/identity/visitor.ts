import { ACTOR_ROLE_LABELS, EXPEDITION_ROLE_LABELS } from '../labels.ts'
import type { Account, AccountStatus, LifecycleState, StaffMember } from '../types.ts'

/** Personne connectée : un membre d'expédition (`Account`) ou l'équipe du QG (`StaffMember`, admin ou chef). */
export type SignedInUser = Account | StaffMember

/** Ce que l'accueil du cockpit sait de la personne connectée. */
export interface CockpitVisitor {
  readonly displayName: string
  readonly roleLabel: string
  readonly kind: 'member' | 'lead' | 'admin' | 'pending' | 'paused'
}

/** Demande pas encore tranchée → `pending`, en pause → `paused` ; sinon le rôle, membre, même refusé ou fermé. */
const ACCOUNT_KINDS: Readonly<Record<AccountStatus, CockpitVisitor['kind']>> = {
  submitted: 'pending',
  in_review: 'pending',
  paused: 'paused',
  rejected: 'member',
  active: 'member',
  closure_scheduled: 'member',
  closed: 'member',
}

/** Comme l'écran d'accès : l'équipe du QG d'abord, puis les comptes. Identifiant inconnu → `null`. */
export function findSignedInUser(state: LifecycleState, userId: string): SignedInUser | null {
  return state.staff.find((member) => member.id === userId) ?? state.accounts.find((account) => account.id === userId) ?? null
}

export function toCockpitVisitor(account: SignedInUser): CockpitVisitor {
  if ('role' in account) {
    return { displayName: account.displayName, roleLabel: ACTOR_ROLE_LABELS[account.role], kind: account.role }
  }
  return {
    displayName: account.request.fullName,
    roleLabel: EXPEDITION_ROLE_LABELS[account.request.expeditionRole],
    kind: ACCOUNT_KINDS[account.status],
  }
}
