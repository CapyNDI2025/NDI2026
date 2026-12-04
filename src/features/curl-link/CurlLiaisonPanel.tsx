import { useId } from 'react'
import hq from '../namib-pulse/components/StarCommand.module.css'
import { PHASE_LABELS, type BoardRow } from './board.ts'
import styles from './CurlLiaisonPanel.module.css'
import { useCurlBoard, type BoardStatus } from './useCurlBoard.ts'

interface CurlLiaisonPanelProps {
  /** Adresse publique du site, réécrite dans les commandes à copier. */
  readonly site?: string
  readonly fetchFn?: typeof fetch
  readonly refreshMs?: number
}

const defaultFetch: typeof fetch = (input, init) => globalThis.fetch(input, init)

function Adventurer({ row }: { readonly row: BoardRow }) {
  return (
    <li className={row.incident === null ? styles.row : `${styles.row} ${styles.alert}`}>
      <span className={styles.number}>n°{row.number}</span>
      <span className={styles.name}>{row.name}</span>
      <span className={styles.detail}>
        Jour {row.day}/{row.totalDays} · {PHASE_LABELS[row.phase]}
      </span>
      <span className={styles.score}>
        {row.score} pts · {row.rank}
      </span>
      {row.incident === null ? null : <span className={styles.incident}>Imprévu : {row.incident}</span>}
    </li>
  )
}

const MESSAGES: Readonly<Record<Exclude<BoardStatus['kind'], 'ready'>, string>> = {
  loading: 'Connexion à la liaison satellite…',
  unavailable: 'Liaison terminal indisponible sur cette version du site.',
  offline: 'Liaison satellite coupée : nouvel essai dans un instant.',
}

function Board({ status }: { readonly status: BoardStatus }) {
  if (status.kind !== 'ready') return <p className={styles.note}>{MESSAGES[status.kind]}</p>
  if (status.rows.length === 0) {
    return <p className={styles.note}>Aucun aventurier en liaison pour l’instant : le premier curl -d apparaîtra ici.</p>
  }
  return (
    <ol className={styles.list}>
      {status.rows.map((row) => (
        <Adventurer key={row.number} row={row} />
      ))}
    </ol>
  )
}

/**
 * Le terminal vu du site : la commande curl de la liaison satellite bas débit, puis, en direct,
 * les aventuriers créés et joués en curl (le classement de `curl /qg`).
 */
export function CurlLiaisonPanel({ site = globalThis.location.origin, fetchFn = defaultFetch, refreshMs }: CurlLiaisonPanelProps) {
  const titleId = useId()
  const status = useCurlBoard(fetchFn, refreshMs)
  return (
    <section className={hq.card} aria-labelledby={titleId}>
      <h2 id={titleId} className={hq.cardTitle}>
        Le cockpit en terminal
      </h2>
      <p className={styles.kicker}>Liaison satellite bas débit</p>
      <p className={styles.lead}>
        Au milieu du désert, un terminal suffit. Mêmes comptes, même QG Star Command :
      </p>
      <code className={styles.command}>curl -sL {site}</code>
      <p className={styles.lead}>Créer son perso, validé aussitôt par le QG :</p>
      <code className={styles.command}>curl -sL -d "nom=Ada&amp;role=science&amp;jours=7" {site}/nouveau</code>
      <h3 className={styles.subtitle}>Aventuriers en liaison</h3>
      <div aria-live="polite">
        <Board status={status} />
      </div>
    </section>
  )
}
