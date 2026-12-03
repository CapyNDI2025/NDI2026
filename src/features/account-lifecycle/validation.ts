import { isoDateToEpoch } from './format.ts'
import type { AccessRequest, EquipmentId, ExpeditionRole } from './types.ts'

export interface RequestDraft {
  readonly fullName: string
  readonly email: string
  readonly expeditionRole: ExpeditionRole | ''
  readonly missionStart: string
  readonly missionEnd: string
  readonly equipment: readonly EquipmentId[]
  readonly motivation: string
}

export type RequestErrors = Readonly<Partial<Record<keyof AccessRequest, string>>>

export const EMPTY_DRAFT: RequestDraft = {
  fullName: '',
  email: '',
  expeditionRole: '',
  missionStart: '',
  missionEnd: '',
  equipment: [],
  motivation: '',
}

// Segments séparés par des caractères exclus : aucun quantificateur imbriqué, donc pas de ReDoS.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+\.[^\s@]+$/

const MIN_NAME = 2
const MIN_MOTIVATION = 10
const MAX_MOTIVATION = 500

export function validateRequest(
  draft: RequestDraft,
  today: string,
): { readonly request: AccessRequest | null; readonly errors: RequestErrors } {
  const fullName = draft.fullName.trim()
  const email = draft.email.trim()
  const motivation = draft.motivation.trim()
  const errors: Partial<Record<keyof AccessRequest, string>> = {}

  if (fullName.length < MIN_NAME) errors.fullName = 'Indiquez votre nom (2 caractères minimum).'
  if (!EMAIL_PATTERN.test(email)) errors.email = 'Indiquez une adresse e-mail valide, par exemple nom@exemple.fr.'
  if (draft.expeditionRole === '') errors.expeditionRole = 'Choisissez votre rôle dans l’expédition.'
  if (isoDateToEpoch(draft.missionStart) === null) {
    errors.missionStart = 'Indiquez la date de début de mission.'
  } else if (draft.missionStart < today) {
    errors.missionStart = 'Le début de mission ne peut pas être dans le passé.'
  }
  if (isoDateToEpoch(draft.missionEnd) === null) {
    errors.missionEnd = 'Indiquez la date de fin de mission.'
  } else if (draft.missionEnd < draft.missionStart) {
    errors.missionEnd = 'La fin de mission doit être le jour du début ou après.'
  }
  if (motivation.length < MIN_MOTIVATION || motivation.length > MAX_MOTIVATION) {
    errors.motivation = `La motivation doit faire entre ${MIN_MOTIVATION} et ${MAX_MOTIVATION} caractères.`
  }

  if (Object.keys(errors).length > 0 || draft.expeditionRole === '') return { request: null, errors }
  return {
    request: {
      fullName,
      email,
      expeditionRole: draft.expeditionRole,
      missionStart: draft.missionStart,
      missionEnd: draft.missionEnd,
      equipment: draft.equipment,
      motivation,
    },
    errors,
  }
}

export type StepIndex = 0 | 1 | 2
export type FieldName = keyof AccessRequest

export const STEPS: Readonly<Record<StepIndex, { readonly title: string; readonly fields: readonly FieldName[] }>> = {
  0: { title: 'Identité', fields: ['fullName', 'email'] },
  1: { title: 'Mission', fields: ['expeditionRole', 'missionStart', 'missionEnd'] },
  2: { title: 'Équipement et motivation', fields: ['equipment', 'motivation'] },
}
export const STEP_INDEXES: readonly StepIndex[] = [0, 1, 2]
export const PREVIOUS_STEP: Readonly<Record<StepIndex, StepIndex>> = { 0: 0, 1: 0, 2: 1 }
export const FIRST_FIELD: Readonly<Record<StepIndex, FieldName>> = { 0: 'fullName', 1: 'expeditionRole', 2: 'equipment' }
const NEXT_STEP: Readonly<Record<StepIndex, StepIndex>> = { 0: 1, 1: 2, 2: 2 }
const STEP_OF: Readonly<Record<FieldName, StepIndex>> = {
  fullName: 0,
  email: 0,
  expeditionRole: 1,
  missionStart: 1,
  missionEnd: 1,
  equipment: 2,
  motivation: 2,
}

export interface StepResolution {
  readonly request: AccessRequest | null
  readonly step: StepIndex
  readonly errors: RequestErrors
  /** Champ à focaliser : premier champ en erreur, ou premier champ de la nouvelle étape. */
  readonly focus: FieldName
}

/** Décide où va le formulaire après « Suivant » ou « Envoyer » : étape suivante, étape en erreur, ou envoi. */
export function resolveStep(draft: RequestDraft, today: string, step: StepIndex): StepResolution {
  const { request, errors } = validateRequest(draft, today)
  const candidates = step === 2 ? STEP_INDEXES : [step]
  const failing = candidates.flatMap((index) => STEPS[index].fields).find((field) => errors[field] !== undefined)
  if (failing === undefined) {
    const next = NEXT_STEP[step]
    return { request, step: next, errors: {}, focus: FIRST_FIELD[next] }
  }
  const target = STEP_OF[failing]
  const visible: Partial<Record<FieldName, string>> = {}
  for (const field of STEPS[target].fields) visible[field] = errors[field]
  return { request: null, step: target, errors: visible, focus: failing }
}
