import type { ReactElement } from 'react'
import type { TextHelper } from '../DecathlonControls.tsx'
import deca from '../DecathlonPage.module.css'
import type { DecathlonProduct } from '../logic.ts'
import { countColumns, formatMeasure, GEOMETRY_COLUMNS, GRAVEL_GEOMETRY } from './gravelGeometry.ts'
import styles from './levels.module.css'

interface GravelGeometryProps extends TextHelper {
  readonly product: DecathlonProduct
  readonly selectedSize: string
}

/** Niveau 1 : seul l'équipement technique (le gravel) affiche ses cotes par taille. */
export function GravelGeometry({ product, selectedSize, t }: GravelGeometryProps): ReactElement | null {
  if (product.id !== 'velo') return null

  return (
    <section className={`${deca.card} ${styles.wide}`} aria-labelledby="gravel-geometry-title">
      <h2 id="gravel-geometry-title" className={deca.subtitle}>
        {t('Géométrie et cotes par taille')}
      </h2>
      <p className={deca.muted}>
        {t('Potence, cintre, manivelles, tige de selle et poids : fiche produit Van Rysel. Géométrie du cadre : valeurs indicatives, à confirmer en magasin. Stack = hauteur du cadre, reach = allonge.')}
      </p>
      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <caption className={styles.caption}>{t('Cotes du Van Rysel GRVL AF, tailles XS à XL')}</caption>
          <thead>
            <tr>
              <th scope="col" rowSpan={2}>
                {t('Taille')}
              </th>
              <th scope="colgroup" colSpan={countColumns('fiche')}>
                {t('Fiche produit')}
              </th>
              <th scope="colgroup" colSpan={countColumns('indicatif')} className={styles.indicative}>
                {t('Cadre · indicatif')}
              </th>
            </tr>
            <tr>
              {GEOMETRY_COLUMNS.map((column) => (
                <th key={column.key} scope="col" className={column.source === 'indicatif' ? styles.indicative : undefined}>
                  {`${t(column.label)} (${column.unit})`}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {GRAVEL_GEOMETRY.map((row) => {
              const selected = row.size === selectedSize
              return (
                <tr key={row.size} className={selected ? styles.selected : undefined} aria-current={selected ? 'true' : undefined}>
                  <th scope="row">{selected ? `${row.size} · ${t('taille choisie')}` : row.size}</th>
                  {GEOMETRY_COLUMNS.map((column) => (
                    <td key={column.key}>{formatMeasure(row[column.key])}</td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
