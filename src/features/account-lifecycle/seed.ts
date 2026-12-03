import { DAY_MS, HOUR_MS } from './config.ts'
import { epochToIsoDate } from './format.ts'
import type { AccessRequest, Account, HistoryEntry, LifecycleState, StaffMember } from './types.ts'

/** Une étape passée de la demande, dans l'ordre chronologique. */
type DemoStep = Pick<HistoryEntry, 'to' | 'at' | 'actorId'> & { readonly note?: string }

type DemoSteps = readonly [DemoStep, ...DemoStep[]]

const ADMIN_ID = 'staff-admin'

const STAFF: readonly StaffMember[] = [
  { id: ADMIN_ID, displayName: 'Camille Durand', email: 'camille.durand@qg.example', role: 'admin' },
  { id: 'staff-lead', displayName: 'Sacha Morel', email: 'sacha.morel@qg.example', role: 'lead' },
]

function toHistory(accountId: string, steps: DemoSteps): readonly HistoryEntry[] {
  return steps.map((step, index) => ({
    id: `${accountId}-entry-${index + 1}`,
    at: step.at,
    actorId: step.actorId,
    from: steps[index - 1]?.to ?? null,
    to: step.to,
    note: step.note ?? null,
  }))
}

/** Le statut et les dates du compte découlent de son historique : ils restent cohérents par construction. */
function demoAccount(id: string, login: string | null, request: AccessRequest, steps: DemoSteps): Account {
  const [first, ...rest] = steps
  const last = rest.at(-1) ?? first
  return {
    id,
    request,
    status: last.to,
    createdAt: first.at,
    updatedAt: last.at,
    login,
    closure: null,
    closedAt: null,
    purgeAt: null,
    onboardingDone: [],
    history: toHistory(id, steps),
  }
}

function missionDates(now: number, startInDays: number, lengthInDays: number) {
  const start = now + startInDays * DAY_MS
  return { missionStart: epochToIsoDate(start), missionEnd: epochToIsoDate(start + lengthInDays * DAY_MS) }
}

function demoMember(now: number): Account {
  const id = 'demo-member'
  return demoAccount(id, 'lea.martin', {
    fullName: 'Léa Martin',
    email: 'lea.martin@expedition.example',
    expeditionRole: 'explorer',
    ...missionDates(now, 7, 121),
    equipment: ['satellite-phone', 'gps-beacon', 'solar-panel'],
    motivation: 'Mission « Seule dans le Namib » : 121 jours en autonomie.',
  }, [
    { to: 'submitted', at: now - 6 * DAY_MS, actorId: id },
    { to: 'in_review', at: now - 5 * DAY_MS, actorId: ADMIN_ID },
    { to: 'active', at: now - 4 * DAY_MS, actorId: ADMIN_ID },
  ])
}

function demoPending(now: number): Account {
  const id = 'demo-pending'
  return demoAccount(id, null, {
    fullName: 'Noé Petit',
    email: 'noe.petit@expedition.example',
    expeditionRole: 'scientist',
    ...missionDates(now, 20, 60),
    equipment: ['satellite-phone'],
    motivation: 'Relevés météo sur le plateau antarctique.',
  }, [{ to: 'submitted', at: now - 2 * HOUR_MS, actorId: id }])
}

function demoPaused(now: number): Account {
  const id = 'demo-paused'
  return demoAccount(id, null, {
    fullName: 'Inès Roux',
    email: 'ines.roux@expedition.example',
    expeditionRole: 'medic',
    ...missionDates(now, 14, 90),
    equipment: ['medical-kit', 'gps-beacon'],
    motivation: "Soutien médical de l'équipe de traversée du Groenland.",
  }, [
    { to: 'submitted', at: now - 3 * DAY_MS, actorId: id },
    { to: 'in_review', at: now - 2 * DAY_MS, actorId: ADMIN_ID },
    { to: 'paused', at: now - DAY_MS, actorId: ADMIN_ID, note: 'Balise GPS en rupture : commande lancée' },
  ])
}

/** État de démonstration : l'équipe du QG et trois demandes à des étapes différentes du parcours. */
export function seedState(now: number): LifecycleState {
  const accounts = [demoMember(now), demoPending(now), demoPaused(now)]
  return { version: 1, staff: STAFF, accounts, notifications: [], clockOffsetMs: 0 }
}
