import { DAY_MS, RETENTION_DAYS } from './config.ts'
import { inboxFor, resolveActor } from './engine.ts'
import { RETENTION_LABELS, STATUS_LABELS } from './labels.ts'
import type {
  AccessRequest,
  Account,
  AccountStatus,
  HistoryEntry,
  LifecycleState,
  Notification,
  RetentionPolicy,
} from './types.ts'

/**
 * Droit d'accès et de portabilité (RGPD, articles 15 et 20) : toutes les données d'un compte dans un document
 * JSON lisible (dates ISO 8601, libellés en clair), construit à l'identique par le serveur et le client local.
 */

/** Version du format, à changer à toute évolution incompatible du document. */
export const EXPORT_FORMAT = 'ndi2026-export/1'

type Dated<T> = Omit<T, 'at'> & { readonly at: string }

export interface ExportDocument {
  readonly format: typeof EXPORT_FORMAT
  readonly exportedAt: string
  readonly account: { readonly id: string; readonly login: string | null; readonly createdAt: string; readonly updatedAt: string }
  readonly status: { readonly code: AccountStatus; readonly label: string }
  readonly request: AccessRequest
  readonly history: readonly Dated<HistoryEntry>[]
  readonly notifications: readonly Dated<Pick<Notification, 'id' | 'at' | 'kind' | 'subject' | 'lines'>>[]
  readonly closure: { readonly closeAt: string; readonly reminderSentAt: string | null; readonly closedAt: string | null } | null
  /** Conservation après fermeture : politique, durée et date de suppression définitive (prévue ou fixée). */
  readonly retention: {
    readonly policy: RetentionPolicy
    readonly label: string
    readonly days: number
    readonly purgeAt: string
  } | null
}

export type ExportOutcome =
  | { readonly ok: true; readonly document: ExportDocument }
  | { readonly ok: false; readonly error: 'unknown_user' | 'not_found' | 'forbidden' }

const iso = (ms: number): string => new Date(ms).toISOString()
const isoOrNull = (ms: number | null): string | null => (ms === null ? null : iso(ms))

function closureOf({ closure, closedAt }: Account): ExportDocument['closure'] {
  if (closure === null) return null
  return { closeAt: iso(closure.closeAt), reminderSentAt: isoOrNull(closure.reminderSentAt), closedAt: isoOrNull(closedAt) }
}

/** Purge fixée à la fermeture ; tant que la fermeture est seulement programmée, prévue après son échéance. */
function retentionOf({ closure, purgeAt }: Account): ExportDocument['retention'] {
  if (closure === null) return null
  const { retention: policy, closeAt } = closure
  const days = RETENTION_DAYS[policy]
  return { policy, label: RETENTION_LABELS[policy], days, purgeAt: iso(purgeAt ?? closeAt + days * DAY_MS) }
}

/** Document d'export du compte et des messages qu'il a reçus (`inbox`, le plus récent d'abord, comme sa boîte). */
export function exportDocumentOf(account: Account, inbox: readonly Notification[], now: number): ExportDocument {
  return {
    format: EXPORT_FORMAT,
    exportedAt: iso(now),
    account: { id: account.id, login: account.login, createdAt: iso(account.createdAt), updatedAt: iso(account.updatedAt) },
    status: { code: account.status, label: STATUS_LABELS[account.status] },
    request: account.request,
    history: account.history.map((entry) => ({ ...entry, at: iso(entry.at) })),
    notifications: inbox.toReversed().map(({ id, at, kind, subject, lines }) => ({ id, at: iso(at), kind, subject, lines })),
    closure: closureOf(account),
    retention: retentionOf(account),
  }
}

/** Seul le titulaire exporte ses données : ni un autre membre ni le QG, qui gère les comptes sans les emporter. */
export function exportFor(state: LifecycleState, accountId: string, userId: string, now: number): ExportOutcome {
  if (resolveActor(state, userId) === null) return { ok: false, error: 'unknown_user' }
  const account = state.accounts.find((item) => item.id === accountId)
  if (account === undefined) return { ok: false, error: 'not_found' }
  if (userId !== accountId) return { ok: false, error: 'forbidden' }
  return { ok: true, document: exportDocumentOf(account, inboxFor(state, accountId), now) }
}

/** `mes-donnees-<login>.json`, ou l'identifiant du compte tant qu'aucun login n'est attribué. */
export function exportFileName({ account }: ExportDocument): string {
  return `mes-donnees-${account.login ?? account.id}.json`
}

/** Fichier téléchargé : JSON indenté, lisible tel quel dans un éditeur de texte. */
export function exportJson(document: ExportDocument): string {
  return `${JSON.stringify(document, null, 2)}\n`
}

/** Le client ne fait qu'enregistrer le document reçu : sa version suffit à le reconnaître. */
export function isExportDocument(value: unknown): value is ExportDocument {
  return typeof value === 'object' && value !== null && 'format' in value && value.format === EXPORT_FORMAT
}
