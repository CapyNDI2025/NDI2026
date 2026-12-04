import type { RefObject } from 'react'
import shared from '../shared.module.css'
import { ConfirmAlert } from './ConfirmAlert.tsx'
import styles from './DemoReset.module.css'
import { useConfirmation } from './useConfirmation.ts'

interface DemoResetProps {
  /** Renvoie `true` si la démo a été réinitialisée ; sinon la confirmation reste ouverte. */
  readonly onReset: () => Promise<boolean>
  /** Titre qui reprend le focus une fois la démo réinitialisée. */
  readonly titleRef: RefObject<HTMLHeadingElement | null>
}

/**
 * Remise à zéro de la démo en deux temps, sans `window.confirm` : le premier clic révèle une alerte
 * qui décrit ce qui sera effacé, le second (« Confirmer la réinitialisation ») lance l'action.
 */
export function DemoReset({ onReset, titleRef }: DemoResetProps) {
  const { confirming, open, cancel, confirm, triggerRef, confirmRef } = useConfirmation(onReset, () =>
    titleRef.current?.focus(),
  )
  return (
    <div className={`${shared.stack} ${styles.zone}`}>
      <div className={shared.row}>
        <button ref={triggerRef} type="button" className={shared.button} aria-expanded={confirming} onClick={open}>
          Réinitialiser la démo
        </button>
      </div>
      {confirming && (
        <ConfirmAlert confirmRef={confirmRef} confirmLabel="Confirmer la réinitialisation" cancelLabel="Annuler"
          message="Les comptes, demandes et messages créés pendant la démo seront effacés, et l’horloge reviendra au présent."
          onConfirm={() => {
            void confirm()
          }}
          onCancel={cancel} />
      )}
    </div>
  )
}
