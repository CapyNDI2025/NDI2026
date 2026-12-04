/**
 * Contrat de données du défi « Jour 1 → Dernier jour » :
 * cycle de vie complet d'un compte de membre d'expédition,
 * de la demande d'accès jusqu'à la fermeture et la purge des données.
 */

export type StaffRole = 'admin' | 'lead'
export type ActorRole = StaffRole | 'member' | 'system'

export type AccountStatus =
  | 'submitted'
  | 'in_review'
  | 'paused'
  | 'rejected'
  | 'active'
  | 'closure_scheduled'
  | 'closed'

export type RetentionPolicy = 'standard' | 'extended'

export type ExpeditionRole = 'explorer' | 'medic' | 'logistician' | 'scientist'

export type EquipmentId = 'satellite-phone' | 'gps-beacon' | 'medical-kit' | 'solar-panel'

export type OnboardingStepId = 'profile' | 'equipment-check' | 'emergency-contact' | 'cockpit-tour'

export interface AccessRequest {
  readonly fullName: string
  readonly email: string
  readonly expeditionRole: ExpeditionRole
  /** Date ISO `YYYY-MM-DD`. */
  readonly missionStart: string
  /** Date ISO `YYYY-MM-DD`, égale ou postérieure à `missionStart`. */
  readonly missionEnd: string
  readonly equipment: readonly EquipmentId[]
  readonly motivation: string
}

export interface Actor {
  readonly id: string
  readonly role: ActorRole
}

export interface HistoryEntry {
  readonly id: string
  /** Horodatage epoch en millisecondes. */
  readonly at: number
  readonly actorId: string
  readonly from: AccountStatus | null
  readonly to: AccountStatus
  readonly note: string | null
}

export interface ClosurePlan {
  readonly closeAt: number
  readonly retention: RetentionPolicy
  readonly reminderSentAt: number | null
}

export interface Account {
  readonly id: string
  readonly request: AccessRequest
  readonly status: AccountStatus
  readonly createdAt: number
  readonly updatedAt: number
  /** Identifiant attribué à l'activation (`prenom.nom`), `null` avant. */
  readonly login: string | null
  readonly closure: ClosurePlan | null
  readonly closedAt: number | null
  /** Suppression définitive des données : fermeture + durée de conservation. */
  readonly purgeAt: number | null
  readonly onboardingDone: readonly OnboardingStepId[]
  readonly history: readonly HistoryEntry[]
}

export type LifecycleEvent =
  | { readonly type: 'start_review' }
  | { readonly type: 'pause'; readonly reason: string }
  | { readonly type: 'resume' }
  | { readonly type: 'approve' }
  | { readonly type: 'reject'; readonly reason: string }
  | { readonly type: 'schedule_closure'; readonly closeAt: number; readonly retention: RetentionPolicy }
  | { readonly type: 'cancel_closure' }
  | { readonly type: 'close' }

export type LifecycleEventType = LifecycleEvent['type']

export type LifecycleError = 'forbidden' | 'invalid_transition' | 'missing_reason' | 'closure_too_soon'

export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: LifecycleError }

export interface TransitionContext {
  readonly now: number
  readonly actor: Actor
  /** Identifiant de la nouvelle entrée d'historique, fourni par l'appelant (aucune source aléatoire ici). */
  readonly entryId: string
}

export type NotificationKind =
  | 'request_received'
  | 'request_acknowledged'
  | 'review_started'
  | 'request_paused'
  | 'request_resumed'
  | 'request_rejected'
  | 'activation_recap'
  | 'closure_scheduled'
  | 'closure_cancelled'
  | 'closure_reminder'
  | 'account_closed'

export interface Notification {
  readonly id: string
  readonly at: number
  readonly kind: NotificationKind
  readonly accountId: string
  /** Destinataires : `Account.id` pour un membre, `StaffMember.id` pour l'équipe du QG. */
  readonly to: readonly string[]
  readonly subject: string
  readonly lines: readonly string[]
}

export interface StaffMember {
  readonly id: string
  readonly displayName: string
  readonly email: string
  readonly role: StaffRole
}

export interface LifecycleState {
  readonly version: 1
  readonly staff: readonly StaffMember[]
  readonly accounts: readonly Account[]
  readonly notifications: readonly Notification[]
  /** Décalage de l'horloge de démonstration (voyage dans le temps), en millisecondes. */
  readonly clockOffsetMs: number
}

export interface LifecycleStore {
  readonly getState: () => LifecycleState
  readonly setState: (next: LifecycleState) => void
  /** Notifie aussi les changements venus d'un autre onglet. Retourne la fonction de désabonnement. */
  readonly subscribe: (listener: (state: LifecycleState) => void) => () => void
}

export type TrackerStepId = 'sent' | 'review' | 'validated' | 'onboarding'
/**
 * `waiting` : la demande attend que le QG la prenne en charge ; `current` : l'étape est en cours ;
 * `paused` : arrêt temporaire, l'examen reprendra ; `rejected` : refus définitif.
 */
export type TrackerStepState = 'done' | 'current' | 'waiting' | 'paused' | 'rejected' | 'upcoming'

export interface TrackerStep {
  readonly id: TrackerStepId
  readonly label: string
  readonly state: TrackerStepState
  readonly at: number | null
}

export interface TrackerView {
  readonly steps: readonly TrackerStep[]
  readonly statusLabel: string
  /** Motif affiché quand la demande est en pause ou refusée, sinon `null`. */
  readonly reason: string | null
}
