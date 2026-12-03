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
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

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
  if (!DATE_PATTERN.test(draft.missionStart)) {
    errors.missionStart = 'Indiquez la date de début de mission.'
  } else if (draft.missionStart < today) {
    errors.missionStart = 'Le début de mission ne peut pas être dans le passé.'
  }
  if (!DATE_PATTERN.test(draft.missionEnd)) {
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
