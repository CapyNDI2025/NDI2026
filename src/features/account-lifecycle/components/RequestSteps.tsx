import type { ChangeEvent, ReactNode } from 'react'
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

type ControlProps = { readonly id: string; readonly 'aria-invalid': boolean; readonly 'aria-describedby'?: string }
type ChangeTarget = ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>

const EQUIPMENT_IDS = Object.keys(EQUIPMENT_LABELS) as EquipmentId[]
const ROLE_IDS = Object.keys(EXPEDITION_ROLE_LABELS) as ExpeditionRole[]
const AUTOCOMPLETE: Partial<Record<FieldName, string>> = { fullName: 'name', email: 'email' }

interface FieldProps extends StepProps {
  readonly name: FieldName
  readonly label: string
  readonly children: (control: ControlProps & { readonly onChange: (event: ChangeTarget) => void }) => ReactNode
}

/** Étiquette, contrôle et message d'erreur reliés par `id` et `aria-describedby`. */
function Field({ uid, errors, onChange, name, label, children }: FieldProps) {
  const error = errors[name]
  const errorId = `${uid}-${name}-error`
  return (
    <div className={shared.field}>
      <label htmlFor={`${uid}-${name}`} className={shared.label}>{label}</label>
      {children({
        id: `${uid}-${name}`,
        'aria-invalid': error !== undefined,
        'aria-describedby': error === undefined ? undefined : errorId,
        onChange: (event) => onChange(name, event.target.value),
      })}
      {error !== undefined && <p id={errorId} className={shared.error}>{error}</p>}
    </div>
  )
}

function TextField(props: StepProps & { readonly name: 'fullName' | 'email' | 'missionStart' | 'missionEnd'; readonly label: string; readonly type: string }) {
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
      <TextField {...props} name="fullName" label="Nom complet" type="text" />
      <TextField {...props} name="email" label="Adresse e-mail" type="email" />
    </>
  )
}

export function MissionStep(props: StepProps) {
  return (
    <>
      <Field {...props} name="expeditionRole" label="Rôle dans l’expédition">
        {(control) => (
          <select {...control} className={shared.input} value={props.draft.expeditionRole}>
            <option value="">Choisir un rôle</option>
            {ROLE_IDS.map((id) => <option key={id} value={id}>{EXPEDITION_ROLE_LABELS[id]}</option>)}
          </select>
        )}
      </Field>
      <TextField {...props} name="missionStart" label="Début de mission" type="date" />
      <TextField {...props} name="missionEnd" label="Fin de mission" type="date" />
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
      <Field {...props} name="motivation" label="Motivation">
        {(control) => <textarea {...control} className={shared.input} rows={5} value={draft.motivation} />}
      </Field>
    </>
  )
}
