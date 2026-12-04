import { EXPEDITION_ROLE_LABELS, STATUS_LABELS } from './labels.ts'
import type { Account, AccountStatus } from './types.ts'

/** Léa Martin, l'exploratrice que Star Command suit en direct (compte de démonstration `demo-member`). */
export const MISSION_MEMBER_ID = 'demo-member'

/** Mission en cours : compte actif, départ programmé compris, comme l'équipe de l'espace chef de mission. */
const ON_MISSION: readonly AccountStatus[] = ['active', 'closure_scheduled']

export interface RosterMember {
  readonly id: string
  readonly name: string
  readonly role: string
  readonly status: AccountStatus
  readonly statusLabel: string
  /** Léa, tant que sa mission dure : elle est mise en avant en tête de liste. */
  readonly onMission: boolean
}

function toMember(account: Account): RosterMember {
  return {
    id: account.id,
    name: account.request.fullName,
    role: EXPEDITION_ROLE_LABELS[account.request.expeditionRole],
    status: account.status,
    statusLabel: STATUS_LABELS[account.status],
    onMission: account.id === MISSION_MEMBER_ID && ON_MISSION.includes(account.status),
  }
}

/** Membres d'expédition de l'équipe : Léa en mission d'abord, puis les autres par nom. */
export function rosterMembers(accounts: readonly Account[]): readonly RosterMember[] {
  return accounts
    .map(toMember)
    .toSorted((a, b) => Number(b.onMission) - Number(a.onMission) || a.name.localeCompare(b.name, 'fr'))
}
