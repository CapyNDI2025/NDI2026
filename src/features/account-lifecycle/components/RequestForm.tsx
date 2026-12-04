import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, Ref } from 'react'
import { hasInput } from '../request-draft.ts'
import type { SavedDraft } from '../request-draft.ts'
import type { AccessRequest, EquipmentId } from '../types.ts'
import { EMPTY_DRAFT, FIRST_FIELD, PREVIOUS_STEP, STEP_INDEXES, STEPS, resolveStep } from '../validation.ts'
import type { FieldName, RequestDraft, RequestErrors, StepIndex } from '../validation.ts'
import shared from '../shared.module.css'
import styles from './RequestForm.module.css'
import { ConfirmAlert } from './ConfirmAlert.tsx'
import { useConfirmation } from './useConfirmation.ts'
import { EquipmentStep, ErrorSummary, IdentityStep, MissionStep } from './RequestSteps.tsx'

interface RequestFormProps {
  /** Reçoit le focus quand le conteneur le demande (ouverture du formulaire). */
  readonly titleRef?: Ref<HTMLHeadingElement>
  /** Brouillon à reprendre (rechargement de la page) ; sinon le formulaire démarre vide. */
  readonly initial?: SavedDraft
  readonly today: string
  /** Envoi en cours : le bouton d'envoi est désactivé. */
  readonly busy?: boolean
  /** Reçoit les champs saisis et l'étape à chaque changement, pour les garder dans l'onglet. */
  readonly onDraftChange: (saved: SavedDraft) => void
  readonly onSubmit: (request: AccessRequest) => void
  readonly onCancel: () => void
}

const BLANK: SavedDraft = { draft: EMPTY_DRAFT, step: 0 }
const NOTHING = () => undefined
const STEP_COMPONENTS = { 0: IdentityStep, 1: MissionStep, 2: EquipmentStep }

export function RequestForm({ titleRef, initial = BLANK, today, busy, onDraftChange, onSubmit, onCancel }: RequestFormProps) {
  const uid = useId()
  const [draft, setDraft] = useState<RequestDraft>(initial.draft)
  const [errors, setErrors] = useState<RequestErrors>({})
  const [step, setStep] = useState<StepIndex>(initial.step)
  const summaryRef = useRef<HTMLElement>(null)
  const [focusRequest, setFocusRequest] = useState<{ readonly field: FieldName } | null>(null)

  useEffect(() => {
    onDraftChange({ draft, step })
  }, [draft, step, onDraftChange])

  // Après chaque changement d'étape, le focus suit : sur le résumé d'erreurs s'il y en a, sinon sur le champ.
  useEffect(() => {
    if (focusRequest === null) return
    const target = summaryRef.current ?? document.getElementById(`${uid}-${focusRequest.field}`)
    target?.focus()
  }, [focusRequest, uid])

  const goTo = (next: StepIndex, nextErrors: RequestErrors, field: FieldName) => {
    setErrors(nextErrors)
    setStep(next)
    setFocusRequest({ field })
  }
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const result = resolveStep(draft, today, step)
    if (step === 2 && result.request !== null) onSubmit(result.request)
    else goTo(result.step, result.errors, result.focus)
  }
  const toggleEquipment = (id: EquipmentId) =>
    setDraft((previous) => ({
      ...previous,
      equipment: previous.equipment.includes(id)
        ? previous.equipment.filter((item) => item !== id)
        : [...previous.equipment, id],
    }))
  const Step = STEP_COMPONENTS[step]
  const abandon = useConfirmation(() => {
    onCancel()
    return Promise.resolve(true)
  }, NOTHING)

  return (
    <form className={`${shared.panel} ${styles.form}`} onSubmit={handleSubmit} noValidate aria-labelledby={`${uid}-title`}>
      <h2 id={`${uid}-title`} className={shared.title} ref={titleRef} tabIndex={-1}>Demande d’accès à l’expédition</h2>
      <ol className={styles.steps}>
        {STEP_INDEXES.map((index) => (
          <li key={index} aria-current={index === step ? 'step' : undefined}>{STEPS[index].title}</li>
        ))}
      </ol>
      <p className={shared.muted} aria-live="polite">
        Étape {step + 1} sur {STEP_INDEXES.length} : {STEPS[step].title}
      </p>
      <div className={shared.stack}>
        <ErrorSummary uid={uid} fields={STEPS[step].fields} errors={errors} summaryRef={summaryRef} />
        <Step uid={uid} draft={draft} errors={errors} today={today}
          onChange={(field, value) => setDraft((previous) => ({ ...previous, [field]: value }))}
          onToggleEquipment={toggleEquipment} />
      </div>
      <div className={shared.row}>
        <button type="button" className={shared.button} ref={abandon.triggerRef} aria-expanded={abandon.confirming}
          onClick={hasInput(draft) ? abandon.open : onCancel}>Annuler</button>
        {step > 0 && (
          <button type="button" className={shared.button}
            onClick={() => goTo(PREVIOUS_STEP[step], {}, FIRST_FIELD[PREVIOUS_STEP[step]])}>Précédent</button>
        )}
        <button type="submit" className={`${shared.button} ${shared.primary}`} disabled={busy}>
          {step === 2 ? 'Envoyer la demande' : 'Suivant'}
        </button>
      </div>
      {abandon.confirming && (
        <ConfirmAlert confirmRef={abandon.confirmRef} message="Abandonner la demande ?"
          confirmLabel="Oui, abandonner" cancelLabel="Continuer la saisie"
          onConfirm={() => {
            void abandon.confirm()
          }}
          onCancel={abandon.cancel} />
      )}
    </form>
  )
}
