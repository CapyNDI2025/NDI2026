import { Keyboard } from 'lucide-react'
import { Fragment, useEffect, useId, useRef } from 'react'
import toggle from '../../comfort/ComfortToggle.module.css'
import shared from '../shared.module.css'
import { SHORTCUTS } from './shortcuts.ts'
import styles from './ShortcutsDialog.module.css'

interface ShortcutsButtonProps {
  readonly onOpen: () => void
}

/** Bouton d'en-tête, du même gabarit que les bascules Sons et Mode fatigue : rend l'aide découvrable sans la touche `?`. */
export function ShortcutsButton({ onOpen }: ShortcutsButtonProps) {
  return (
    <button type="button" className={toggle.toggle} aria-keyshortcuts="?" aria-haspopup="dialog" title="Raccourcis clavier (?)" onClick={onOpen}>
      <Keyboard size={20} aria-hidden="true" />
      <span className={shared.srOnly}>Raccourcis clavier</span>
    </button>
  )
}

interface ShortcutsDialogProps {
  readonly open: boolean
  readonly onClose: () => void
}

/**
 * Fenêtre d'aide en `<dialog>` modal natif : le reste de la page devient inerte (focus piégé) et Échap la ferme.
 * Le focus revient à l'élément d'origine à la fermeture.
 */
export function ShortcutsDialog({ open, onClose }: ShortcutsDialogProps) {
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const origin = useRef<Element | null>(null)

  useEffect(() => {
    const element = dialog.current
    if (!element || element.open === open) return
    if (open) {
      origin.current = document.activeElement
      element.showModal()
    } else {
      element.close()
    }
  }, [open])

  /** Échap, bouton ou `close()` : tous passent par l'évènement `close`, d'où le focus est rendu. */
  const handleClose = () => {
    if (origin.current instanceof HTMLElement) origin.current.focus()
    onClose()
  }

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} onClose={handleClose}>
      <h2 id={titleId} className={shared.title}>
        Raccourcis clavier
      </h2>
      <dl className={styles.list}>
        {SHORTCUTS.map(({ keys, label, action }) => (
          <Fragment key={action}>
            <dt className={styles.keys}>
              {keys.map((key, index) => (
                <Fragment key={key}>
                  {index > 0 ? <span className={shared.muted}>puis</span> : null}
                  <kbd className={styles.kbd}>{key}</kbd>
                </Fragment>
              ))}
            </dt>
            <dd className={styles.label}>{label}</dd>
          </Fragment>
        ))}
      </dl>
      <p className={shared.muted}>Les raccourcis sont désactivés pendant une saisie.</p>
      <button type="button" className={shared.button} onClick={onClose}>
        Fermer
      </button>
    </dialog>
  )
}
