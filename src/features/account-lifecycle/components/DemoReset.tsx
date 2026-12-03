import { useEffect, useId, useRef, useState } from 'react'
import type { RefObject } from 'react'
import shared from '../shared.module.css'
import styles from './DemoReset.module.css'

interface DemoResetProps {
  /** Renvoie `true` si la démo a été réinitialisée ; sinon la confirmation reste ouverte. */
  readonly onReset: () => Promise<boolean>
  /** Titre qui reprend le focus une fois la démo réinitialisée. */
  readonly titleRef: RefObject<HTMLHeadingElement | null>
}

/** Ouverture : le focus va à la confirmation. Annulation : il revient au bouton. Réussite : il passe au titre. */
function useConfirmation({ onReset, titleRef }: DemoResetProps) {
  const [confirming, setConfirming] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (confirming) confirmRef.current?.focus()
  }, [confirming])

  function cancel() {
    setConfirming(false)
    triggerRef.current?.focus()
  }

  async function confirm() {
    if (await onReset()) {
      setConfirming(false)
      titleRef.current?.focus()
    }
  }

  return { confirming, open: () => setConfirming(true), cancel, confirm, triggerRef, confirmRef }
}

/**
 * Remise à zéro de la démo en deux temps, sans `window.confirm` : le premier clic révèle une alerte
 * qui décrit ce qui sera effacé, le second (« Confirmer la réinitialisation ») lance l'action.
 */
export function DemoReset(props: DemoResetProps) {
  const { confirming, open, cancel, confirm, triggerRef, confirmRef } = useConfirmation(props)
  const warningId = useId()
  return (
    <div className={`${shared.stack} ${styles.zone}`}>
      <div className={shared.row}>
        <button ref={triggerRef} type="button" className={shared.button} aria-expanded={confirming} onClick={open}>
          Réinitialiser la démo
        </button>
      </div>
      {confirming && (
        <div role="alert" className={shared.stack}>
          <p id={warningId} className={shared.error}>
            Les comptes, demandes et messages créés pendant la démo seront effacés, et l’horloge reviendra au présent.
          </p>
          <div className={shared.row}>
            <button ref={confirmRef} type="button" className={`${shared.button} ${styles.danger}`}
              aria-describedby={warningId}
              onClick={() => {
                void confirm()
              }}>
              Confirmer la réinitialisation
            </button>
            <button type="button" className={shared.button} onClick={cancel}>
              Annuler
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
