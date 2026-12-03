import { ONBOARDING_STEP_IDS } from './config.ts'
import { STATUS_LABELS } from './labels.ts'
import type {
  Account,
  AccountStatus,
  HistoryEntry,
  TrackerStep,
  TrackerStepId,
  TrackerStepState,
  TrackerView,
} from './types.ts'

const STEP_LABELS: Readonly<Record<TrackerStepId, string>> = {
  sent: 'Demande envoyée',
  review: 'Examen par le QG',
  validated: 'Compte validé',
  onboarding: 'Prise en main',
}

const STEP_ORDER: readonly TrackerStepId[] = ['sent', 'review', 'validated', 'onboarding']

type StepStates = readonly [TrackerStepState, TrackerStepState, TrackerStepState, TrackerStepState]

const WAITING_FOR_REVIEW: StepStates = ['done', 'current', 'upcoming', 'upcoming']
const ACCEPTED: StepStates = ['done', 'done', 'done', 'current']
const ALL_DONE: StepStates = ['done', 'done', 'done', 'done']

const STATES_BY_STATUS: Readonly<Record<AccountStatus, StepStates>> = {
  submitted: WAITING_FOR_REVIEW,
  in_review: WAITING_FOR_REVIEW,
  paused: ['done', 'blocked', 'upcoming', 'upcoming'],
  rejected: ['done', 'done', 'blocked', 'upcoming'],
  active: ACCEPTED,
  closure_scheduled: ACCEPTED,
  closed: ALL_DONE,
}

function lastEntryTo(history: readonly HistoryEntry[], status: AccountStatus): HistoryEntry | undefined {
  return history.findLast((entry) => entry.to === status)
}

function stepTimestamp(stepId: TrackerStepId, history: readonly HistoryEntry[]): number | null {
  switch (stepId) {
    case 'sent':
      return lastEntryTo(history, 'submitted')?.at ?? null
    case 'review':
      return lastEntryTo(history, 'in_review')?.at ?? null
    case 'validated':
      return (lastEntryTo(history, 'active') ?? lastEntryTo(history, 'rejected'))?.at ?? null
    case 'onboarding':
      return null
  }
}

function reasonFor(account: Account): string | null {
  if (account.status === 'paused' || account.status === 'rejected') {
    return lastEntryTo(account.history, account.status)?.note ?? null
  }
  return null
}

function isOnboardingComplete(account: Account): boolean {
  return ONBOARDING_STEP_IDS.every((stepId) => account.onboardingDone.includes(stepId))
}

/** Vue de suivi côté demandeur : où en est ma demande, et pourquoi. */
export function trackerView(account: Account): TrackerView {
  const states = [...STATES_BY_STATUS[account.status]]
  const accepted = account.status === 'active' || account.status === 'closure_scheduled'
  if (accepted && isOnboardingComplete(account)) {
    states[3] = 'done'
  }
  const steps: readonly TrackerStep[] = STEP_ORDER.map((id, index) => ({
    id,
    label: STEP_LABELS[id],
    state: states[index] ?? 'upcoming',
    at: stepTimestamp(id, account.history),
  }))
  return { steps, statusLabel: STATUS_LABELS[account.status], reason: reasonFor(account) }
}
