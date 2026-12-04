import shared from '../../account-lifecycle/shared.module.css'
import type { ChangeType } from '../changelog.ts'
import { isSelected } from '../filter.ts'
import type { TypeCount } from '../filter.ts'
import styles from './ChangelogPage.module.css'

const TOGGLE = `${shared.button} ${styles.toggle}`

interface TypeFilterProps {
  readonly counts: readonly TypeCount[]
  readonly selected: ReadonlySet<ChangeType>
  readonly onToggle: (type: ChangeType) => void
  readonly onReset: () => void
}

/** Boutons bascule, un par type présent ; « Tout » est actif tant que rien n'est choisi. */
export function TypeFilter({ counts, selected, onToggle, onReset }: TypeFilterProps) {
  return (
    <fieldset className={`${shared.row} ${styles.filter}`}>
      <legend className={shared.srOnly}>Filtrer par type</legend>
      <button type="button" className={TOGGLE} aria-pressed={selected.size === 0} onClick={onReset}>
        Tout
      </button>
      {counts.map(({ type, label, count }) => (
        <button key={type} type="button" className={TOGGLE} aria-pressed={isSelected(selected, type)} onClick={() => onToggle(type)}>
          {label} ({count})
        </button>
      ))}
    </fieldset>
  )
}
