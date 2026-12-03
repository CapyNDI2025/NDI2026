import type {
  AccessRequest,
  Account,
  Actor,
  LifecycleState,
  StaffMember,
} from '../features/account-lifecycle/types.ts'

/** Instant de référence des tests : 4 décembre 2026, 02:00 UTC (03:00 à Paris). */
export const NOW = Date.UTC(2026, 11, 4, 2, 0)

export const ADMIN: StaffMember = {
  id: 'staff-admin',
  displayName: 'Camille Durand',
  email: 'camille.durand@qg.example',
  role: 'admin',
}

export const LEAD: StaffMember = {
  id: 'staff-lead',
  displayName: 'Sacha Morel',
  email: 'sacha.morel@qg.example',
  role: 'lead',
}

export const STAFF: readonly StaffMember[] = [ADMIN, LEAD]

export const ADMIN_ACTOR: Actor = { id: ADMIN.id, role: 'admin' }
export const LEAD_ACTOR: Actor = { id: LEAD.id, role: 'lead' }
export const SYSTEM_ACTOR: Actor = { id: 'system', role: 'system' }

export function makeRequest(overrides: Partial<AccessRequest> = {}): AccessRequest {
  return {
    fullName: 'Léa Martin',
    email: 'lea.martin@expedition.example',
    expeditionRole: 'explorer',
    missionStart: '2026-12-10',
    missionEnd: '2027-04-10',
    equipment: ['satellite-phone', 'gps-beacon'],
    motivation: 'Mission « Seule dans le Namib » : 121 jours en autonomie.',
    ...overrides,
  }
}

export function makeAccount(overrides: Partial<Account> = {}): Account {
  return {
    id: 'account-1',
    request: makeRequest(),
    status: 'submitted',
    createdAt: NOW,
    updatedAt: NOW,
    login: null,
    closure: null,
    closedAt: null,
    purgeAt: null,
    onboardingDone: [],
    history: [{ id: 'entry-1', at: NOW, actorId: 'account-1', from: null, to: 'submitted', note: null }],
    ...overrides,
  }
}

export function memberActor(account: Account): Actor {
  return { id: account.id, role: 'member' }
}

export function makeState(overrides: Partial<LifecycleState> = {}): LifecycleState {
  return {
    version: 1,
    staff: STAFF,
    accounts: [makeAccount()],
    notifications: [],
    clockOffsetMs: 0,
    ...overrides,
  }
}
