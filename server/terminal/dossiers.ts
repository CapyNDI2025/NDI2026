import { STATUS_LABELS } from '../../src/features/account-lifecycle/labels.ts'
import type { Account, AccountStatus, ExpeditionRole, LifecycleState } from '../../src/features/account-lifecycle/types.ts'
import { clean, paint, type Tone } from './ansi.ts'
import { fit } from './layout.ts'
import { PANEL_TEXT_WIDTH } from './view.ts'

const STATUS_TONES: Readonly<Record<AccountStatus, Tone>> = {
  submitted: 'sun',
  in_review: 'sun',
  paused: 'alert',
  rejected: 'alert',
  active: 'mint',
  closure_scheduled: 'mint',
  closed: 'muted',
}

/** Libellés courts des rôles, pour tenir dans une colonne de tableau. */
export const ROLE_SHORT: Readonly<Record<ExpeditionRole, string>> = {
  explorer: 'Exploration',
  medic: 'Médecine',
  logistician: 'Logistique',
  scientist: 'Science',
}

/** Libellés courts des statuts, pour tenir dans une colonne de tableau. */
export const STATUS_SHORT: Readonly<Record<AccountStatus, string>> = { ...STATUS_LABELS, submitted: 'En attente du QG' }

type StatusLabels = Readonly<Record<AccountStatus, string>>

export function statusBadge(status: AccountStatus, labels: StatusLabels = STATUS_LABELS): string {
  return paint(`● ${labels[status]}`, STATUS_TONES[status])
}

/** Nom du dossier en tête d'encart : nettoyé, en capitales, tronqué à la largeur de l'encart. */
export function panelName(account: Account): string {
  return paint(fit(clean(account.request.fullName).toUpperCase(), PANEL_TEXT_WIDTH), 'strong')
}

/** Dossiers dans l'ordre d'arrivée : leur numéro (1, 2, 3…) sert d'adresse courte dans les commandes. */
export function numberedAccounts(state: LifecycleState): readonly Account[] {
  return state.accounts.toSorted((a, b) => a.createdAt - b.createdAt)
}

/** Dossier désigné par son numéro dans le chemin, ou `null`. */
export function accountByNumber(state: LifecycleState, param: string | undefined): Account | null {
  if (param === undefined || !/^\d{1,4}$/.test(param)) return null
  return numberedAccounts(state)[Number(param) - 1] ?? null
}

export function numberOf(state: LifecycleState, accountId: string): number {
  return numberedAccounts(state).findIndex((account) => account.id === accountId) + 1
}

/** `2026-12-10` devient `10/12/26`. */
export function shortDate(iso: string): string {
  const [year = '', month = '', day = ''] = iso.split('-')
  return `${day}/${month}/${year.slice(2)}`
}

/** Nom affiché de l'auteur d'une étape : membre du QG, demandeur, ou automate. */
export function actorName(state: LifecycleState, actorId: string): string {
  const staff = state.staff.find((member) => member.id === actorId)
  if (staff !== undefined) return `${staff.displayName} (QG)`
  const account = state.accounts.find((candidate) => candidate.id === actorId)
  return account?.request.fullName ?? 'Automatique'
}

/** Dossier qui doit exister (juste créé ou modifié) : son absence est une erreur interne. */
export function requireAccount(state: LifecycleState, accountId: string): Account {
  const account = state.accounts.find((candidate) => candidate.id === accountId)
  if (account === undefined) throw new Error(`Dossier ${accountId} absent de l'état`)
  return account
}
