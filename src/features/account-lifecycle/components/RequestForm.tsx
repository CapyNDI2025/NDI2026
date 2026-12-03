import { useEffect, useId, useState } from 'react'
import type { ChangeEvent, FormEvent, ReactNode } from 'react'
import { EQUIPMENT_LABELS, EXPEDITION_ROLE_LABELS } from '../labels.ts'
import type { AccessRequest, EquipmentId, ExpeditionRole } from '../types.ts'
import { EMPTY_DRAFT, validateRequest } from '../validation.ts'
import type { RequestDraft, RequestErrors } from '../validation.ts'
import shared from '../shared.module.css'
import styles from './RequestForm.module.css'

interface RequestFormProps {
  readonly today: string
  readonly onSubmit: (request: AccessRequest) => void
  readonly onCancel: () => void
}

type FieldName = keyof AccessRequest

type StepIndex = 0 | 1 | 2

interface StepDef {
  readonly title: string
  readonly fields: readonly FieldName[]
}

const STEPS: Readonly<Record<StepIndex, StepDef>> = {
  0: { title: 'Identité', fields: ['fullName', 'email'] },
  1: { title: 'Mission', fields: ['expeditionRole', 'missionStart', 'missionEnd'] },
  2: { title: 'Équipement et motivation', fields: ['equipment', 'motivation'] },
}
const ALL_STEPS: readonly StepIndex[] = [0, 1, 2]
const LAST_STEP: StepIndex = 2
const NEXT: Readonly<Record<StepIndex, StepIndex>> = { 0: 1, 1: 2, 2: 2 }
const PREVIOUS: Readonly<Record<StepIndex, StepIndex>> = { 0: 0, 1: 0, 2: 1 }
const STEP_OF: Readonly<Record<FieldName, StepIndex>> = {
  fullName: 0,
  email: 0,
  expeditionRole: 1,
  missionStart: 1,
  missionEnd: 1,
  equipment: 2,
  motivation: 2,
}

const EQUIPMENT_IDS = Object.keys(EQUIPMENT_LABELS) as EquipmentId[]
const ROLE_IDS = Object.keys(EXPEDITION_ROLE_LABELS) as ExpeditionRole[]


export function RequestForm({ today, onSubmit, onCancel }: RequestFormProps) {
  const uid = useId()
  const [draft, setDraft] = useState<RequestDraft>(EMPTY_DRAFT)
  const [errors, setErrors] = useState<RequestErrors>({})
  const [step, setStep] = useState<StepIndex>(0)
  const [focusRequest, setFocusRequest] = useState<{ readonly field: FieldName } | null>(null)

  // Après une validation échouée, le focus va sur le premier champ invalide.
  useEffect(() => {
    if (focusRequest !== null) document.getElementById(`${uid}-${focusRequest.field}`)?.focus()
  }, [focusRequest, uid])

  const current = STEPS[step]
  const isLast = step === LAST_STEP
  const idOf = (field: FieldName) => `${uid}-${field}`
  const errorIdOf = (field: FieldName) => `${uid}-${field}-error`
  const fieldProps = (field: FieldName) => ({
    id: idOf(field),
    'aria-invalid': errors[field] !== undefined,
    'aria-describedby': errors[field] === undefined ? undefined : errorIdOf(field),
  })
  const textChange =
    (field: FieldName) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      setDraft((previous) => ({ ...previous, [field]: event.target.value }))
    }
  const toggleEquipment = (id: EquipmentId) => {
    setDraft((previous) => ({
      ...previous,
      equipment: previous.equipment.includes(id)
        ? previous.equipment.filter((item) => item !== id)
        : [...previous.equipment, id],
    }))
  }

  const renderError = (field: FieldName): ReactNode =>
    errors[field] === undefined ? null : (
      <p id={errorIdOf(field)} className={shared.error}>{errors[field]}</p>
    )

  const textField = (field: 'fullName' | 'email' | 'missionStart' | 'missionEnd', label: string, type: string) => (
    <div className={shared.field}>
      <label htmlFor={idOf(field)} className={shared.label}>{label}</label>
      <input
        {...fieldProps(field)}
        className={shared.input}
        type={type}
        value={draft[field]}
        min={field === 'missionStart' ? today : undefined}
        autoComplete={field === 'fullName' ? 'name' : field === 'email' ? 'email' : undefined}
        onChange={textChange(field)}
      />
      {renderError(field)}
    </div>
  )

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const result = validateRequest(draft, today)
    if (isLast && result.request !== null) {
      onSubmit(result.request)
      return
    }
    // Étape courante d'abord ; à l'envoi, on remonte à la première étape en erreur.
    const candidates = isLast ? ALL_STEPS : [step]
    const failing = candidates
      .flatMap((index) => STEPS[index].fields)
      .find((field) => result.errors[field] !== undefined)
    if (failing === undefined) {
      setErrors({})
      setStep(NEXT[step])
      return
    }
    const targetStep = STEP_OF[failing]
    const visible: Partial<Record<FieldName, string>> = {}
    for (const field of STEPS[targetStep].fields) visible[field] = result.errors[field]
    setErrors(visible)
    setStep(targetStep)
    setFocusRequest({ field: failing })
  }

  return (
    <form className={shared.panel} onSubmit={handleSubmit} noValidate aria-labelledby={`${uid}-title`}>
      <h2 id={`${uid}-title`} className={shared.title}>Demande d’accès à l’expédition</h2>
      <p className={shared.muted} aria-live="polite">
        Étape {step + 1} sur {ALL_STEPS.length} : {current.title}
      </p>
      <div className={shared.stack}>
        {step === 0 && (
          <>
            {textField('fullName', 'Nom complet', 'text')}
            {textField('email', 'Adresse e-mail', 'email')}
          </>
        )}
        {step === 1 && (
          <>
            <div className={shared.field}>
              <label htmlFor={idOf('expeditionRole')} className={shared.label}>Rôle dans l’expédition</label>
              <select
                {...fieldProps('expeditionRole')}
                className={shared.input}
                value={draft.expeditionRole}
                onChange={textChange('expeditionRole')}
              >
                <option value="">Choisir un rôle</option>
                {ROLE_IDS.map((id) => (
                  <option key={id} value={id}>{EXPEDITION_ROLE_LABELS[id]}</option>
                ))}
              </select>
              {renderError('expeditionRole')}
            </div>
            {textField('missionStart', 'Début de mission', 'date')}
            {textField('missionEnd', 'Fin de mission', 'date')}
          </>
        )}
        {step === 2 && (
          <>
            <fieldset className={styles.fieldset}>
              <legend className={shared.label}>Équipement demandé (facultatif)</legend>
              {EQUIPMENT_IDS.map((id) => (
                <label key={id} className={styles.check}>
                  <input type="checkbox" checked={draft.equipment.includes(id)} onChange={() => toggleEquipment(id)} />
                  {EQUIPMENT_LABELS[id]}
                </label>
              ))}
            </fieldset>
            <div className={shared.field}>
              <label htmlFor={idOf('motivation')} className={shared.label}>Motivation</label>
              <textarea
                {...fieldProps('motivation')}
                className={shared.input}
                rows={5}
                value={draft.motivation}
                onChange={textChange('motivation')}
              />
              {renderError('motivation')}
            </div>
          </>
        )}
      </div>
      <div className={shared.row}>
        <button type="button" className={shared.button} onClick={onCancel}>Annuler</button>
        {step > 0 && (
          <button type="button" className={shared.button} onClick={() => setStep(PREVIOUS[step])}>Précédent</button>
        )}
        <button type="submit" className={`${shared.button} ${shared.primary}`}>
          {isLast ? 'Envoyer la demande' : 'Suivant'}
        </button>
      </div>
    </form>
  )
}
