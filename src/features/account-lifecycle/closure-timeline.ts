import { DAY_MS, REMINDER_BEFORE_MS, RETENTION_DAYS } from './config.ts'
import { formatDate } from './format.ts'
import type { Account, RetentionPolicy } from './types.ts'

/** Couleur de l'anneau : vert, ambre dès le moment du rappel (J-2), rouge sous 24 h. */
export type Urgency = 'calm' | 'reminder' | 'imminent'

export interface RingView {
  /** Part du délai restant, de 0 (échéance) à 1 (délai entier depuis la programmation). */
  readonly fraction: number
  readonly urgency: Urgency
}

export type MilestoneId = 'today' | 'reminder' | 'closure' | 'purge'

export interface Milestone {
  readonly id: MilestoneId
  readonly at: number
  /** Phrase complète, lue telle quelle par les lecteurs d'écran. */
  readonly text: string
  /** Jalon franchi : rappel envoyé, compte fermé. */
  readonly done: boolean
}

const TODAY_LABEL = "Aujourd'hui,"

/** Même borne inclusive que `dueReminders` pour l'ambre. */
export function urgencyOf(remainingMs: number): Urgency {
  if (remainingMs < DAY_MS) {
    return 'imminent'
  }
  return remainingMs <= REMINDER_BEFORE_MS ? 'reminder' : 'calm'
}

/** Dernière programmation de la fermeture (une étape de prise en main modifie `updatedAt` entre-temps). */
function scheduledSince(account: Account): number {
  return account.history.findLast((entry) => entry.to === 'closure_scheduled')?.at ?? account.updatedAt
}

export function ringView(account: Account, closeAt: number, now: number): RingView {
  const remaining = closeAt - now
  const total = Math.max(closeAt - scheduledSince(account), 1)
  return { fraction: Math.min(1, Math.max(0, remaining / total)), urgency: urgencyOf(remaining) }
}

/** Purge définitive des données : fermeture + durée de conservation choisie. */
export function purgeDate(closeAt: number, retention: RetentionPolicy): number {
  return closeAt + RETENTION_DAYS[retention] * DAY_MS
}

function milestone(id: MilestoneId, at: number, label: string, done: boolean): Milestone {
  return { id, at, text: `${label} ${formatDate(at)}`, done }
}

function chronological(milestones: readonly Milestone[]): readonly Milestone[] {
  return milestones.toSorted((a, b) => a.at - b.at)
}

/** Jalons d'une fermeture à venir (programmée, ou aperçu du formulaire avec `reminderSentAt` à `null`). */
export function plannedMilestones(
  now: number,
  closeAt: number,
  retention: RetentionPolicy,
  reminderSentAt: number | null,
): readonly Milestone[] {
  const reminder =
    reminderSentAt === null
      ? milestone('reminder', closeAt - REMINDER_BEFORE_MS, 'Rappel J-2 prévu le', false)
      : milestone('reminder', reminderSentAt, 'Rappel J-2 envoyé le', true)
  return chronological([
    milestone('today', now, TODAY_LABEL, false),
    reminder,
    milestone('closure', closeAt, 'Fermeture du compte le', false),
    milestone('purge', purgeDate(closeAt, retention), 'Purge définitive des données le', false),
  ])
}

export function closedMilestones(now: number, closedAt: number, purgeAt: number): readonly Milestone[] {
  return chronological([
    milestone('closure', closedAt, 'Fermé le', true),
    milestone('today', now, TODAY_LABEL, false),
    milestone('purge', purgeAt, 'Données supprimées le', false),
  ])
}
