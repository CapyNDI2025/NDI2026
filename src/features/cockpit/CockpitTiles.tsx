import { Check, Copy } from 'lucide-react'
import { useRef, useState } from 'react'
import styles from './CockpitHome.module.css'
import { SATELLITE_TILE, type TileCopy } from './welcome.ts'

export function TileBody({ tile }: { readonly tile: TileCopy }) {
  return (
    <>
      <span className={styles.tileIcon}>
        <tile.icon size={22} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <strong>{tile.title}</strong>
      <span className={styles.tileText}>{tile.text}</span>
    </>
  )
}

const STATUS = {
  idle: '',
  copied: 'Commande copiée : collez-la dans un terminal.',
  manual: 'Copie automatique indisponible : la commande est sélectionnée, faites Ctrl+C.',
} as const

/**
 * Liaison satellite bas débit : la commande curl de l'accueil du jeu en 80 colonnes, construite depuis l'adresse
 * visitée (comme `siteUrl()` côté serveur), avec copie en un geste et repli par sélection.
 */
export function SatelliteTile() {
  const command = `curl -sL ${window.location.origin}`
  const field = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<keyof typeof STATUS>('idle')
  const selectForManualCopy = (): void => {
    field.current?.select()
    setStatus('manual')
  }
  const copy = (): void => {
    const clipboard: Clipboard | undefined = navigator.clipboard
    if (clipboard === undefined) {
      selectForManualCopy()
      return
    }
    clipboard.writeText(command).then(() => setStatus('copied'), selectForManualCopy)
  }
  return (
    <div className={styles.tile}>
      <TileBody tile={SATELLITE_TILE} />
      <div className={styles.command}>
        <input
          ref={field}
          className={styles.commandField}
          readOnly
          value={command}
          aria-label="Commande curl de la liaison satellite"
          onFocus={(event) => event.currentTarget.select()}
        />
        <button type="button" className={styles.copy} aria-label="Copier la commande curl" onClick={copy}>
          {status === 'copied' ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
          Copier
        </button>
      </div>
      <span className={styles.tileText}>
        Le menu du terminal mène ensuite au registre <code>/equipe</code>, à la salle du QG <code>/qg</code> et à la journée
        d'un aventurier.
      </span>
      <output className={styles.copyStatus} aria-live="polite">
        {STATUS[status]}
      </output>
    </div>
  )
}
