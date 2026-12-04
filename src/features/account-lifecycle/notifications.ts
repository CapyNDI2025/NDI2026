import { ONBOARDING_STEP_IDS } from './config.ts'
import { formatDate } from './format.ts'
import { EQUIPMENT_LABELS, RETENTION_LABELS, STATUS_LABELS } from './labels.ts'
import type {
  Account,
  LifecycleEvent,
  LifecycleEventType,
  Notification,
  NotificationKind,
  StaffMember,
} from './types.ts'

interface Draft {
  readonly kind: NotificationKind
  readonly to: readonly string[]
  readonly subject: string
  readonly lines: readonly string[]
}

interface Context {
  readonly after: Account
  /** Motif de l'événement, chaîne vide s'il n'en porte pas. */
  readonly reason: string
  readonly staff: readonly StaffMember[]
  readonly now: number
}

type DraftBuilder = (context: Context) => Draft

const hello = (account: Account): string => `Bonjour ${account.request.fullName},`

/** Le membre, tous les admins et tous les chefs de mission. */
function everyone(account: Account, staff: readonly StaffMember[]): readonly string[] {
  return [account.id, ...staff.map((member) => member.id)]
}

function admins(staff: readonly StaffMember[]): readonly string[] {
  return staff.filter((member) => member.role === 'admin').map((member) => member.id)
}

function reasonOf(event: LifecycleEvent): string {
  return 'reason' in event ? event.reason : ''
}

function equipmentLine(account: Account): string {
  const labels = account.request.equipment.map((id) => EQUIPMENT_LABELS[id])
  return `Équipement attribué : ${labels.length > 0 ? labels.join(', ') : 'aucun'}`
}

function closureLines(after: Account): readonly string[] {
  const intro = `Une fermeture est programmée pour le compte de ${after.request.fullName}.`
  if (!after.closure) {
    return [intro, "L'échéance n'est pas encore précisée."]
  }
  return [
    intro,
    `Fermeture définitive : ${formatDate(after.closure.closeAt)}`,
    `Conservation des données : ${RETENTION_LABELS[after.closure.retention]}`,
  ]
}

const toMember: (kind: NotificationKind, subject: string, body: (context: Context) => readonly string[]) => DraftBuilder =
  (kind, subject, body) => (context) => ({
    kind,
    to: [context.after.id],
    subject,
    lines: [hello(context.after), ...body(context)],
  })

/** Le sujet nomme le compte : la boîte du QG reçoit ces messages pour tous les comptes. */
const toEveryone: (kind: NotificationKind, subject: string, body: (context: Context) => readonly string[]) => DraftBuilder =
  (kind, subject, body) => (context) => ({
    kind,
    to: everyone(context.after, context.staff),
    subject: `${subject} : ${context.after.request.fullName}`,
    lines: body(context),
  })

const acknowledgement = toMember('request_acknowledged', 'Demande bien reçue', () => [
  "Votre demande d'accès au cockpit de mission est bien enregistrée.",
  "Prochaine étape : un administrateur du QG la prend en charge, puis l'examine.",
  'Vous serez prévenu(e) ici à chaque changement de statut.',
])

const DRAFT_BUILDERS: Readonly<Record<LifecycleEventType, DraftBuilder>> = {
  start_review: toMember('review_started', "Votre demande est en cours d'examen", () => [
    "Le QG a pris en charge votre demande d'accès : un administrateur l'examine.",
    'Vous serez prévenu(e) dès que la décision sera prise.',
  ]),
  pause: toMember('request_paused', 'Votre demande est en pause', ({ reason }) => [
    `Votre demande est mise en pause. Motif : ${reason}`,
    "Elle reprendra dès que le point sera levé ; rien n'est à refaire.",
  ]),
  resume: toMember('request_resumed', 'Votre demande reprend', () => [
    "Bonne nouvelle : l'examen de votre demande a repris.",
  ]),
  reject: toMember('request_rejected', 'Votre demande est refusée', ({ reason }) => [
    `Votre demande d'accès a été refusée. Motif : ${reason}`,
    'Vous pouvez contacter le QG pour en discuter.',
  ]),
  approve: toEveryone('activation_recap', "Récapitulatif d'activation", ({ after }) => [
    `${hello(after)} votre compte est activé.`,
    `Identifiant : ${after.login ?? 'à définir'}`,
    'Accès : cockpit de mission, check-lists, télé-assistance',
    equipmentLine(after),
    `Prochaines étapes : compléter la prise en main (${ONBOARDING_STEP_IDS.length} étapes)`,
  ]),
  schedule_closure: toEveryone('closure_scheduled', 'Fermeture programmée', ({ after }) =>
    closureLines(after),
  ),
  cancel_closure: toEveryone('closure_cancelled', 'Fermeture annulée', ({ after }) => [
    `La fermeture programmée du compte de ${after.request.fullName} est annulée.`,
    `Le compte reste actif (statut : ${STATUS_LABELS[after.status]}).`,
  ]),
  close: toEveryone('account_closed', 'Compte fermé', ({ after, now }) => [
    `Le compte de ${after.request.fullName} est fermé.`,
    `Suppression définitive des données : ${formatDate(after.purgeAt ?? now)}`,
  ]),
}

function finalize(draft: Draft, accountId: string, id: string, now: number): Notification {
  return { id, at: now, accountId, ...draft }
}

export function notificationForSubmission(
  account: Account,
  staff: readonly StaffMember[],
  id: string,
  now: number,
): Notification {
  return finalize(
    {
      kind: 'request_received',
      to: admins(staff),
      subject: `Nouvelle demande d'accès : ${account.request.fullName}`,
      lines: [
        `${account.request.fullName} demande un accès au cockpit de mission.`,
        `Mission du ${account.request.missionStart} au ${account.request.missionEnd}.`,
        `Motivation : ${account.request.motivation}`,
      ],
    },
    account.id,
    id,
    now,
  )
}

/** Accusé de réception adressé au demandeur. */
export function notificationForAcknowledgement(account: Account, id: string, now: number): Notification {
  return finalize(acknowledgement({ after: account, reason: '', staff: [], now }), account.id, id, now)
}

export function notificationForEvent(
  event: LifecycleEvent,
  after: Account,
  staff: readonly StaffMember[],
  id: string,
  now: number,
): Notification {
  return finalize(DRAFT_BUILDERS[event.type]({ after, reason: reasonOf(event), staff, now }), after.id, id, now)
}

export function reminderNotification(
  account: Account,
  staff: readonly StaffMember[],
  id: string,
  now: number,
): Notification {
  const closeAt = account.closure?.closeAt ?? now
  return finalize(
    {
      kind: 'closure_reminder',
      to: everyone(account, staff),
      subject: `Rappel : fermeture de ${account.request.fullName} le ${formatDate(closeAt)}`,
      lines: [
        `Le compte de ${account.request.fullName} sera fermé le ${formatDate(closeAt)}.`,
        'Il est encore temps d\'annuler la fermeture si elle n\'est plus d\'actualité.',
      ],
    },
    account.id,
    id,
    now,
  )
}
