import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, SyntheticEvent } from 'react'
import shared from '../shared.module.css'
import styles from './ReasonForm.module.css'

interface ReasonFormProps {
  readonly title: string
  /** Envoi en cours : « Confirmer » est désactivé. */
  readonly busy?: boolean
  readonly onConfirm: (reason: string) => void
  readonly onCancel: () => void
}

export function ReasonForm({ title, busy, onConfirm, onCancel }: ReasonFormProps) {
  const [reason, setReason] = useState('')
  const [invalid, setInvalid] = useState(false)
  const fieldId = useId()
  const errorId = `${fieldId}-error`
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  const sent = useRef(false)
  const trimmed = reason.trim()

  useEffect(() => {
    fieldRef.current?.focus()
  }, [])

  // Après un envoi parti de ce formulaire qui a échoué (il reste ouvert), le focus revient au motif.
  // La fin d'une autre action (horloge de démo, par exemple) ne le déplace pas.
  useEffect(() => {
    if (!busy && sent.current) {
      sent.current = false
      fieldRef.current?.focus()
    }
  }, [busy])

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault()
    if (trimmed === '') {
      setInvalid(true)
      fieldRef.current?.focus()
    } else {
      sent.current = true
      onConfirm(trimmed)
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onCancel()
    }
  }

  return (
    <form className={shared.stack} onSubmit={handleSubmit} noValidate>
      <div className={shared.field}>
        <div className={shared.row}>
          <label className={shared.label} htmlFor={fieldId}>
            {title}
          </label>
          <span className={styles.required}>(obligatoire)</span>
        </div>
        <textarea
          ref={fieldRef}
          id={fieldId}
          className={`${shared.input} ${styles.textarea}`}
          rows={3}
          aria-required="true"
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          onKeyDown={handleKeyDown}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value)
            setInvalid(false)
          }}
        />
        {invalid && (
          <p id={errorId} className={shared.error}>
            Indiquez un motif avant de confirmer.
          </p>
        )}
      </div>
      <div className={shared.row}>
        <button
          type="submit"
          className={`${shared.button} ${shared.primary}`}
          disabled={busy}
          onKeyDown={handleKeyDown}
        >
          Confirmer
        </button>
        <button type="button" className={shared.button} onClick={onCancel} onKeyDown={handleKeyDown}>
          Annuler
        </button>
      </div>
    </form>
  )
}
