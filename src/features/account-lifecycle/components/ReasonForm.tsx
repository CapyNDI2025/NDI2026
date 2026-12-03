import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, SyntheticEvent } from 'react'
import shared from '../shared.module.css'
import styles from './ReasonForm.module.css'

interface ReasonFormProps {
  readonly title: string
  readonly onConfirm: (reason: string) => void
  readonly onCancel: () => void
}

export function ReasonForm({ title, onConfirm, onCancel }: ReasonFormProps) {
  const [reason, setReason] = useState('')
  const fieldId = useId()
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  const trimmed = reason.trim()

  useEffect(() => {
    fieldRef.current?.focus()
  }, [])

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault()
    if (trimmed !== '') {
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
    <form className={`${shared.stack} ${styles.form}`} onSubmit={handleSubmit}>
      <div className={shared.field}>
        <label className={shared.label} htmlFor={fieldId}>
          {title}
        </label>
        <textarea
          ref={fieldRef}
          id={fieldId}
          className={`${shared.input} ${styles.textarea}`}
          rows={3}
          required
          onKeyDown={handleKeyDown}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </div>
      <div className={shared.row}>
        <button
          type="submit"
          className={`${shared.button} ${shared.primary}`}
          disabled={trimmed === ''}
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
