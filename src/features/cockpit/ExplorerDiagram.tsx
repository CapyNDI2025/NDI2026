import { describeVitals } from '../namib-pulse/vitals.ts'
import { useNamibPulse } from '../namib-pulse/useNamibPulse.ts'
import styles from './ExplorerDiagram.module.css'
import { explorerLinks, wireStart } from './diagram.ts'

/**
 * « L'explorateur connecté » (sujet, page 2) : six capteurs reliés à Léa, lus en direct et sans minuterie dans la
 * simulation partagée entre onglets. Les fils sont décoratifs ; chaque capteur et la légende restent du vrai texte.
 */
export function ExplorerDiagram() {
  const { state } = useNamibPulse({ audible: false, simulating: false })
  const links = explorerLinks(state)
  return (
    <figure className={styles.figure}>
      <div className={styles.diagram}>
        <svg className={styles.wires} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {links.map((link, index) => {
            const start = wireStart(link)
            return <line key={link.id} x1={start.x} y1={start.y} x2={50} y2={50} pathLength={1} style={{ animationDelay: `${200 + index * 90}ms` }} />
          })}
        </svg>
        {links.map((link) => (
          <p key={link.id} className={`${styles.node} ${styles[link.side]}`} style={{ gridRow: link.row }}>
            <span className={styles.icon}>
              <link.icon size={22} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className={styles.label}>{link.label}</span>
            <strong className={styles.value}>{link.value}</strong>
          </p>
        ))}
        <p className={styles.core}>
          <span className={styles.halo} aria-hidden="true" />
          Léa
          <small>jour {state.dayNumber}</small>
        </p>
      </div>
      <figcaption className={styles.caption}>Léa Martin en direct de sa montre NamibPulse X1 : {describeVitals(state.watch)}.</figcaption>
    </figure>
  )
}
