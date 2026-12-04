import { DAY_MS } from './config.ts'
import { formatCountdown } from './format.ts'
import { onboardingProgress } from './onboarding.ts'
import type { Account, AccountStatus } from './types.ts'

/** Une prise en main encore incomplète plus de 2 jours après l'activation est à relancer. */
const NUDGE_AFTER_MS = 2 * DAY_MS

/** L'équipe : comptes actifs, départ programmé compris (comme « Comptes actifs » dans la file du QG). */
const TEAM_STATUSES: readonly AccountStatus[] = ['active', 'closure_scheduled']
/** Arrivées en cours : demandes en attente de prise en charge ou en cours d'examen. */
const ARRIVAL_STATUSES: readonly AccountStatus[] = ['submitted', 'in_review']

export interface TeamMember {
  readonly account: Account
  readonly done: number
  readonly total: number
}

interface Departure {
  readonly account: Account
  readonly closeAt: number
  readonly countdown: string
  readonly reminderSent: boolean
}

interface Nudge {
  readonly member: TeamMember
  /** Jours entiers écoulés depuis l'activation. */
  readonly idleDays: number
}

interface LeadOverview {
  readonly team: readonly TeamMember[]
  readonly arrivals: readonly Account[]
  readonly departures: readonly Departure[]
  readonly nudges: readonly Nudge[]
}

function byName(a: Account, b: Account): number {
  return a.request.fullName.localeCompare(b.request.fullName, 'fr')
}

function toDeparture(account: Account, now: number): readonly Departure[] {
  const { closure } = account
  if (account.status !== 'closure_scheduled' || closure === null) {
    return []
  }
  const { closeAt, reminderSentAt } = closure
  return [{ account, closeAt, countdown: formatCountdown(closeAt - now), reminderSent: reminderSentAt !== null }]
}

/** Activation : première entrée d'historique vers `active`. Sans elle, le compte compte comme activé à l'instant. */
function toNudge(member: TeamMember, now: number): readonly Nudge[] {
  const activatedAt = member.account.history.find((entry) => entry.to === 'active')?.at ?? now
  const idleMs = now - activatedAt
  if (member.done === member.total || idleMs <= NUDGE_AFTER_MS) {
    return []
  }
  return [{ member, idleDays: Math.floor(idleMs / DAY_MS) }]
}

/** Équipe par nom, arrivées les plus anciennes d'abord, départs par échéance, relances par attente puis par nom. */
export function leadView(accounts: readonly Account[], now: number): LeadOverview {
  const team: readonly TeamMember[] = accounts
    .filter((account) => TEAM_STATUSES.includes(account.status))
    .toSorted(byName)
    .map((account) => ({ account, ...onboardingProgress(account) }))
  return {
    team,
    arrivals: accounts.filter((account) => ARRIVAL_STATUSES.includes(account.status)).toSorted((a, b) => a.createdAt - b.createdAt),
    departures: accounts.flatMap((account) => toDeparture(account, now)).toSorted((a, b) => a.closeAt - b.closeAt),
    nudges: team.flatMap((member) => toNudge(member, now)).toSorted((a, b) => b.idleDays - a.idleDays),
  }
}
