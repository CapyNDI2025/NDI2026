import { useState } from 'react'
import { pulseStore } from '../namib-pulse/store.ts'
import { readPackItemId } from './gearLink.ts'
import styles from './PackOriginBanner.module.css'

interface PackOrigin {
  readonly day: number
  readonly label: string
  readonly packed: boolean
}

/** Item of Léa's pack named by the address, `null` when the visitor does not come from her journey. */
function readPackOrigin(): PackOrigin | null {
  const itemId = readPackItemId(window.location.search)
  if (itemId === null) return null
  const state = pulseStore.load()
  const item = state.packItems.find((candidate) => candidate.id === itemId)
  return item ? { day: state.dayNumber, label: item.label, packed: item.checked } : null
}

/** Discreet reminder, on arrival from the journey, that this gear belongs in Léa's pack. */
export function PackOriginBanner() {
  const [origin] = useState(readPackOrigin)
  if (!origin) return null
  return (
    <aside className={styles.banner} aria-label="Paquetage de Léa">
      <p className={styles.text}>
        <strong>Dans le paquetage de Léa — jour {origin.day}</strong>
        <span>
          {origin.label} · {origin.packed ? 'déjà dans le sac' : 'encore à mettre dans le sac'}
        </span>
      </p>
      <a className={styles.back} href="/voyage">
        Retour au paquetage de Léa
      </a>
    </aside>
  )
}
