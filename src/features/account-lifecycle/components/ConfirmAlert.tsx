import { useId } from 'react'
import type { RefObject } from 'react'
import shared from '../shared.module.css'
import styles from './ConfirmAlert.module.css'

interface ConfirmAlertProps {
  /** Ce qui sera perdu ou fait : annoncé à l'ouverture et lu avec le bouton de confirmation. */
  readonly message: string
  readonly confirmLabel: string
  readonly cancelLabel: string
  readonly confirmRef: RefObject<HTMLButtonElement | null>
  readonly onConfirm: () => void
  readonly onCancel: () => void
}

/** Alerte de confirmation (sans `window.confirm`) : à afficher quand `useConfirmation` est ouvert. */
export function ConfirmAlert({ message, confirmLabel, cancelLabel, confirmRef, onConfirm, onCancel }: ConfirmAlertProps) {
  const messageId = useId()
  return (
    <div role="alert" className={shared.stack}>
      <p id={messageId} className={shared.error}>
        {message}
      </p>
      <div className={shared.row}>
        <button ref={confirmRef} type="button" className={`${shared.button} ${styles.danger}`}
          aria-describedby={messageId} onClick={onConfirm}>
          {confirmLabel}
        </button>
        <button type="button" className={shared.button} onClick={onCancel}>
          {cancelLabel}
        </button>
      </div>
    </div>
  )
}
