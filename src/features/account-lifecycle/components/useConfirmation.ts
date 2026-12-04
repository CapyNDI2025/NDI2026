import { useEffect, useRef, useState } from 'react'

/**
 * Confirmation en deux temps. Ouverture : le focus va au bouton de confirmation. Annulation : il revient au
 * bouton déclencheur. Réussite (`onConfirm` renvoie `true`) : l'alerte se ferme et `onDone` place le focus.
 */
export function useConfirmation(onConfirm: () => Promise<boolean>, onDone: () => void) {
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
    if (await onConfirm()) {
      setConfirming(false)
      onDone()
    }
  }

  return { confirming, open: () => setConfirming(true), cancel, confirm, triggerRef, confirmRef }
}
