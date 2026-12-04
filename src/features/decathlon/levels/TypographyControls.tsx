import type { ReactElement } from 'react'
import deca from '../DecathlonPage.module.css'
import { MAX_TYPE_STEP, type Typography } from './useTypography.ts'
import styles from './levels.module.css'

interface TypographyControlsProps {
  readonly typography: Typography
}

/**
 * Niveau 3 : taille du texte et interligne de la fiche, mémorisés.
 * Aux bornes, `aria-disabled` (et non `disabled`) garde le focus sur le bouton.
 */
export function TypographyControls({ typography }: TypographyControlsProps): ReactElement {
  const { settings, percent } = typography
  return (
    <fieldset className={styles.typo} aria-label="Ajustement typographique">
      <legend className={styles.typoLabel}>Texte</legend>
      <button
        type="button"
        className={deca.btn}
        aria-label="Réduire la taille du texte"
        aria-disabled={settings.step === 0}
        onClick={typography.decrease}
      >
        A−
      </button>
      <button
        type="button"
        className={deca.btn}
        aria-label="Agrandir la taille du texte"
        aria-disabled={settings.step === MAX_TYPE_STEP}
        onClick={typography.increase}
      >
        A+
      </button>
      <button type="button" className={deca.btn} aria-pressed={settings.airy} onClick={typography.toggleAiry}>
        Interligne aéré
      </button>
      <output className={styles.typoStatus} aria-live="polite">
        {`Taille du texte ${percent} % · interligne ${settings.airy ? 'aéré' : 'standard'}`}
      </output>
    </fieldset>
  )
}
