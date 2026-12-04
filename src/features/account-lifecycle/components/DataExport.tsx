import { CheckCircle2, Download } from 'lucide-react'
import { useState } from 'react'
import { exportDocumentOf, exportFileName, exportJson } from '../export.ts'
import type { ExportDocument } from '../export.ts'
import { formatDate } from '../format.ts'
import type { Account, Notification } from '../types.ts'
import shared from '../shared.module.css'
import styles from './DataExport.module.css'

interface DataExportProps {
  readonly account: Account
  /** Messages reçus par le membre, tels que sa boîte de réception les affiche. */
  readonly inbox: readonly Notification[]
  readonly now: number
}

/** Message de la région live : un nouvel `id` remplace le nœud, donc un même texte est annoncé à nouveau. */
interface Notice {
  readonly id: number
  readonly text: string
}

/** Le navigateur a lu le fichier bien avant : le lien temporaire est ensuite révoqué. */
const REVOKE_DELAY_MS = 10_000
const SIZE = new Intl.NumberFormat('fr-FR', { style: 'unit', unit: 'kilobyte', maximumFractionDigits: 1 })

/** Enregistre le document via un lien temporaire vers un `Blob` et renvoie sa taille en octets. */
function save(exported: ExportDocument): number {
  const blob = new Blob([exportJson(exported)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  Object.assign(document.createElement('a'), { href: url, download: exportFileName(exported) }).click()
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS)
  return blob.size
}

function contents({ history, notifications, retention }: ExportDocument): readonly string[] {
  return [
    'Demande et statut',
    `Historique (${history.length})`,
    `Messages reçus (${notifications.length})`,
    retention === null ? 'Aucune fermeture programmée' : `Suppression le ${formatDate(Date.parse(retention.purgeAt))}`,
  ]
}

/** « Mes données » : droit d'accès et de portabilité, tout le dossier du membre dans un fichier JSON. */
export function DataExport({ account, inbox, now }: DataExportProps) {
  const [notice, setNotice] = useState<Notice | null>(null)
  const exported = exportDocumentOf(account, inbox, now)
  const download = () => {
    const text = `Fichier « ${exportFileName(exported)} » enregistré (${SIZE.format(save(exported) / 1000)}).`
    setNotice((previous) => ({ id: (previous?.id ?? 0) + 1, text }))
  }
  return (
    <section className={shared.panel} aria-labelledby="data-export-title">
      <h2 className={shared.title} id="data-export-title">
        Mes données
      </h2>
      <p className={shared.muted}>
        Le RGPD vous garantit l’accès à vos données et leur portabilité : téléchargez à tout moment, dans un
        fichier JSON lisible, tout ce que l’expédition conserve sur vous.
      </p>
      <ul className={`${shared.row} ${styles.contents}`} aria-label="Contenu du fichier">
        {contents(exported).map((item) => (
          <li key={item} className={shared.badge}>
            {item}
          </li>
        ))}
      </ul>
      <div className={shared.row}>
        <button type="button" className={`${shared.button} ${styles.button}`} onClick={download}>
          <Download aria-hidden="true" className={styles.icon} size={16} />
          Télécharger mes données
        </button>
        <output className={shared.muted}>
          {notice && (
            <span key={notice.id} className={styles.notice}>
              <CheckCircle2 aria-hidden="true" className={styles.done} size={16} />
              {notice.text}
            </span>
          )}
        </output>
      </div>
    </section>
  )
}
