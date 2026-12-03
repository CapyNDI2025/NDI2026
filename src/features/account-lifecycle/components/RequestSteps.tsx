import type { ChangeEvent, ReactNode, RefObject } from 'react'
import { EQUIPMENT_LABELS, EXPEDITION_ROLE_LABELS } from '../labels.ts'
import type { EquipmentId, ExpeditionRole } from '../types.ts'
import type { FieldName, RequestDraft, RequestErrors } from '../validation.ts'
import shared from '../shared.module.css'
import styles from './RequestForm.module.css'

export interface StepProps {
  readonly uid: string
  readonly draft: RequestDraft
  readonly errors: RequestErrors
  readonly today: string
  readonly onChange: (field: FieldName, value: string) => void
  readonly onToggleEquipment: (id: EquipmentId) => void
}

type ControlProps = {
  readonly id: string
  readonly 'aria-invalid': boolean
  readonly 'aria-required': true
  readonly 'aria-describedby'?: string
}
type ChangeTarget = ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>

const EQUIPMENT_IDS = Object.keys(EQUIPMENT_LABELS) as EquipmentId[]
const ROLE_IDS = Object.keys(EXPEDITION_ROLE_LABELS) as ExpeditionRole[]
const FIELD_LABELS: Readonly<Record<FieldName, string>> = {
  equipment: 'Équipement demandé',
  fullName: 'Nom complet',
  email: 'Adresse e-mail',
  expeditionRole: 'Rôle dans l’expédition',
  missionStart: 'Début de mission',
  missionEnd: 'Fin de mission',
  motivation: 'Motivation',
}
const AUTOCOMPLETE: Partial<Record<FieldName, string>> = { fullName: 'name', email: 'email' }

interface FieldProps extends StepProps {
  readonly name: FieldName
  readonly children: (control: ControlProps & { readonly onChange: (event: ChangeTarget) => void }) => ReactNode
}

/** Étiquette, contrôle et message d'erreur reliés par `id` et `aria-describedby`. */
function Field({ uid, errors, onChange, name, children }: FieldProps) {
  const error = errors[name]
  const errorId = `${uid}-${name}-error`
  return (
    <div className={shared.field}>
      <label htmlFor={`${uid}-${name}`} className={shared.label}>
        {FIELD_LABELS[name]} <span className={styles.required}>(obligatoire)</span>
      </label>
      {children({
        id: `${uid}-${name}`,
        'aria-invalid': error !== undefined,
        'aria-required': true,
        'aria-describedby': error === undefined ? undefined : errorId,
        onChange: (event) => onChange(name, event.target.value),
      })}
      {error !== undefined && <p id={errorId} className={shared.error}>{error}</p>}
    </div>
  )
}

export function ErrorSummary({ uid, fields, errors, summaryRef }: {
  readonly uid: string
  readonly fields: readonly FieldName[]
  readonly errors: RequestErrors
  readonly summaryRef: RefObject<HTMLElement | null>
}) {
  const failing = fields.filter((field) => errors[field] !== undefined)
  if (failing.length === 0) return null
  return (
    <section ref={summaryRef} tabIndex={-1} className={styles.summary} aria-labelledby={`${uid}-summary`}>
      <h3 id={`${uid}-summary`} className={styles.summaryTitle}>
        {failing.length} {failing.length > 1 ? 'erreurs' : 'erreur'} à corriger
      </h3>
      <ul className={styles.summaryList}>
        {failing.map((field) => (
          <li key={field}>
            <button type="button" className={styles.summaryLink}
              onClick={() => document.getElementById(`${uid}-${field}`)?.focus()}>
              {FIELD_LABELS[field]} : {errors[field]}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function TextField(props: StepProps & { readonly name: 'fullName' | 'email' | 'missionStart' | 'missionEnd'; readonly type: string }) {
  const { name, type, draft, today } = props
  return (
    <Field {...props}>
      {(control) => (
        <input {...control} className={shared.input} type={type} value={draft[name]}
          min={name === 'missionStart' ? today : undefined} autoComplete={AUTOCOMPLETE[name]} />
      )}
    </Field>
  )
}

export function IdentityStep(props: StepProps) {
  return (
    <>
      <TextField {...props} name="fullName" type="text" />
      <TextField {...props} name="email" type="email" />
    </>
  )
}

export function MissionStep(props: StepProps) {
  return (
    <>
      <Field {...props} name="expeditionRole">
        {(control) => (
          <select {...control} className={shared.input} value={props.draft.expeditionRole}>
            <option value="">Choisir un rôle</option>
            {ROLE_IDS.map((id) => <option key={id} value={id}>{EXPEDITION_ROLE_LABELS[id]}</option>)}
          </select>
        )}
      </Field>
      <TextField {...props} name="missionStart" type="date" />
      <TextField {...props} name="missionEnd" type="date" />
    </>
  )
}

export function EquipmentStep(props: StepProps) {
  const { uid, draft, onToggleEquipment } = props
  return (
    <>
      <fieldset className={styles.fieldset}>
        <legend className={shared.label}>Équipement demandé (facultatif)</legend>
        {EQUIPMENT_IDS.map((id, index) => (
          <label key={id} className={styles.check}>
            <input id={index === 0 ? `${uid}-equipment` : undefined} type="checkbox"
              checked={draft.equipment.includes(id)} onChange={() => onToggleEquipment(id)} />
            {EQUIPMENT_LABELS[id]}
          </label>
        ))}
      </fieldset>
      <Field {...props} name="motivation">
        {(control) => <textarea {...control} className={shared.input} rows={5} value={draft.motivation} />}
      </Field>
    </>
  )
}
