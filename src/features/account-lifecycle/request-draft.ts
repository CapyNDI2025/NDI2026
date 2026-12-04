import { attemptParse, attemptRead, attemptWrite, isRecord } from './session.ts'
import { EQUIPMENT_LABELS, EXPEDITION_ROLE_LABELS } from './labels.ts'
import type { EquipmentId, ExpeditionRole } from './types.ts'
import { STEP_INDEXES } from './validation.ts'
import type { RequestDraft, StepIndex } from './validation.ts'

/** Brouillon de la demande d'accès : les champs saisis et l'étape courante, propres à l'onglet (`sessionStorage`). */
export interface SavedDraft {
  readonly draft: RequestDraft
  readonly step: StepIndex
}

const DRAFT_KEY = 'ndi2026.account-lifecycle.request-draft'
const TEXT_FIELDS = ['fullName', 'email', 'missionStart', 'missionEnd', 'motivation'] as const

/** Au moins un champ est rempli (les espaces seuls ne comptent pas). */
export function hasInput(draft: RequestDraft): boolean {
  return TEXT_FIELDS.some((field) => draft[field].trim() !== '') || draft.expeditionRole !== '' || draft.equipment.length > 0
}

/** Lit le brouillon. Stockage illisible, JSON invalide ou forme inattendue → `null`. */
export function readDraft(storage: Pick<Storage, 'getItem'>): SavedDraft | null {
  const raw = attemptRead(() => storage.getItem(DRAFT_KEY))
  return raw === null ? null : parseDraft(attemptParse(raw))
}

/** Écrit le brouillon, ou le supprime s'il est vide. Une erreur de stockage est ignorée. */
export function writeDraft(storage: Pick<Storage, 'setItem' | 'removeItem'>, saved: SavedDraft): void {
  if (!hasInput(saved.draft)) {
    clearDraft(storage)
    return
  }
  attemptWrite(() => {
    storage.setItem(DRAFT_KEY, JSON.stringify(saved))
  })
}

export function clearDraft(storage: Pick<Storage, 'removeItem'>): void {
  attemptWrite(() => {
    storage.removeItem(DRAFT_KEY)
  })
}

const isRole = (value: unknown): value is ExpeditionRole | '' =>
  value === '' || (typeof value === 'string' && Object.hasOwn(EXPEDITION_ROLE_LABELS, value))
const isEquipment = (value: unknown): value is EquipmentId =>
  typeof value === 'string' && Object.hasOwn(EQUIPMENT_LABELS, value)
const isStep = (value: unknown): value is StepIndex => STEP_INDEXES.some((index) => index === value)

const isText = (value: unknown): value is string => typeof value === 'string'

function parseDraft(parsed: unknown): SavedDraft | null {
  if (!isRecord(parsed) || !isRecord(parsed.draft) || !isStep(parsed.step)) return null
  const { fullName, email, missionStart, missionEnd, motivation, expeditionRole, equipment } = parsed.draft
  if (!isText(fullName) || !isText(email) || !isText(missionStart) || !isText(missionEnd) || !isText(motivation)) return null
  if (!isRole(expeditionRole) || !Array.isArray(equipment) || !equipment.every(isEquipment)) return null
  return { draft: { fullName, email, expeditionRole, missionStart, missionEnd, equipment, motivation }, step: parsed.step }
}
