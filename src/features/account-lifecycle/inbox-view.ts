import { attemptParse, attemptRead, attemptWrite } from './session.ts'
import type { Account, Notification, NotificationKind, StaffMember } from './types.ts'

/** Vue de la boîte de réception : messages lus (par onglet et par utilisateur), filtres rapides, en-têtes d'e-mail. */

export type InboxFilter = 'all' | 'unread' | 'decisions' | 'closure'

export const INBOX_FILTERS: readonly { readonly id: InboxFilter; readonly label: string }[] = [
  { id: 'all', label: 'Tout' },
  { id: 'unread', label: 'Non lus' },
  { id: 'decisions', label: 'Décisions' },
  { id: 'closure', label: 'Fermeture' },
]

/** Messages lus, et messages ouverts : un message lu à l'ouverture reste visible sous « Non lus ». */
export interface InboxMarks {
  readonly read: ReadonlySet<string>
  readonly open: ReadonlySet<string>
}

const DECISION_KINDS: readonly NotificationKind[] = ['request_paused', 'request_rejected', 'activation_recap']
const CLOSURE_KINDS: readonly NotificationKind[] = ['closure_scheduled', 'closure_reminder', 'account_closed']

const MATCHERS: Readonly<Record<InboxFilter, (notification: Notification, marks: InboxMarks) => boolean>> = {
  all: () => true,
  unread: ({ id }, { read, open }) => !read.has(id) || open.has(id),
  decisions: ({ kind }) => DECISION_KINDS.includes(kind),
  closure: ({ kind }) => CLOSURE_KINDS.includes(kind),
}

export function filterInbox(
  notifications: readonly Notification[],
  filter: InboxFilter,
  marks: InboxMarks,
): readonly Notification[] {
  return notifications.filter((notification) => MATCHERS[filter](notification, marks))
}

export function countUnread(notifications: readonly Notification[], read: ReadonlySet<string>): number {
  return notifications.filter(({ id }) => !read.has(id)).length
}

export function unreadLabel(count: number): string {
  if (count === 0) return 'tout est lu'
  return count === 1 ? '1 non lu' : `${count} non lus`
}

export function toggled(ids: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(ids)
  if (!next.delete(id)) next.add(id)
  return next
}

const readKey = (userId: string): string => `ndi2026.account-lifecycle.inbox-read.${userId}`

/** Messages lus par `userId` dans cet onglet. Stockage illisible ou contenu inattendu → aucun. */
export function readReadIds(storage: Pick<Storage, 'getItem'>, userId: string): ReadonlySet<string> {
  const raw = attemptRead(() => storage.getItem(readKey(userId)))
  const parsed = raw === null ? null : attemptParse(raw)
  const items: readonly unknown[] = Array.isArray(parsed) ? parsed : []
  return new Set(items.filter((id): id is string => typeof id === 'string'))
}

/** Ajoute `ids` aux messages lus et les enregistre ; un stockage refusé garde l'état en mémoire. */
export function markRead(
  storage: Pick<Storage, 'setItem'>,
  userId: string,
  read: ReadonlySet<string>,
  ids: readonly string[],
): ReadonlySet<string> {
  const next = new Set([...read, ...ids])
  attemptWrite(() => {
    storage.setItem(readKey(userId), JSON.stringify([...next]))
  })
  return next
}

export function directoryNames(
  staff: readonly StaffMember[] = [],
  accounts: readonly Account[] = [],
): ReadonlyMap<string, string> {
  return new Map([
    ...staff.map((member) => [member.id, member.displayName] as const),
    ...accounts.map((account) => [account.id, account.request.fullName] as const),
  ])
}

/** « À : » d'un message : les noms connus, « (vous) » pour le lecteur, puis le nombre de destinataires inconnus. */
export function recipientsLabel(to: readonly string[], names: ReadonlyMap<string, string>, viewerId: string): string {
  const labels = to.map((id) => {
    const name = names.get(id)
    if (id !== viewerId) return name
    return name === undefined ? 'vous' : `${name} (vous)`
  })
  const known = labels.filter((label): label is string => label !== undefined)
  const unknown = labels.length - known.length
  if (unknown === 0) return known.join(', ')
  return [...known, unknown === 1 ? '1 autre destinataire' : `${unknown} autres destinataires`].join(', ')
}

export interface AccessFact {
  readonly label: string
  readonly value: string
}

/** Corps d'un message : le texte, et les lignes « Libellé : valeur » mises en valeur dans « Vos accès ». */
export interface MailBody {
  readonly prose: readonly string[]
  readonly access: readonly AccessFact[]
}

const ACCESS_LABELS: readonly string[] = ['Identifiant', 'Accès', 'Équipement attribué']

function accessFact(line: string): AccessFact | null {
  const at = line.indexOf(' : ')
  const label = line.slice(0, Math.max(at, 0))
  return ACCESS_LABELS.includes(label) ? { label, value: line.slice(at + 3) } : null
}

export function splitAccess({ kind, lines }: Notification): MailBody {
  const facts = lines.map((line) => (kind === 'activation_recap' ? accessFact(line) : null))
  return {
    prose: lines.filter((_line, index) => facts[index] === null),
    access: facts.filter((fact): fact is AccessFact => fact !== null),
  }
}

const fullDateFormatter = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'full',
  timeStyle: 'short',
  timeZone: 'Europe/Paris',
})

/** Exemple : « vendredi 4 décembre 2026 à 03:00 » (heure de Paris). */
export function formatFullDate(ms: number): string {
  return fullDateFormatter.format(ms)
}
