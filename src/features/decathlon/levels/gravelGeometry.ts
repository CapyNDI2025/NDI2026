/**
 * Cotes du Van Rysel GRVL AF par taille.
 * - `fiche` : relevé dans `velo.json` (dépôt Weamix, rubriques « Poste de pilotage », « Transmission »,
 *   « Position » et « Poids du vélo ») ; les tailles groupées (M/L, XS/S) sont dépliées.
 * - `indicatif` : la géométrie du cadre n'est pas dans le JSON ; valeurs plausibles d'un gravel
 *   aluminium endurance, à confirmer en magasin.
 * Le JSON ne donne aucune cote pour le XXL : le tableau s'arrête au XL.
 */
export type GeometrySource = 'fiche' | 'indicatif'

export interface GeometryColumn {
  readonly key: GeometryKey
  readonly label: string
  readonly unit: string
  readonly source: GeometrySource
}

export type GeometryKey =
  | 'stem'
  | 'handlebar'
  | 'crank'
  | 'seatpost'
  | 'weight'
  | 'stack'
  | 'reach'
  | 'topTube'
  | 'seatTube'

export type GeometryRow = Readonly<Record<GeometryKey, number>> & { readonly size: string }

export const GEOMETRY_COLUMNS: readonly GeometryColumn[] = [
  { key: 'stem', label: 'Potence', unit: 'mm', source: 'fiche' },
  { key: 'handlebar', label: 'Cintre', unit: 'mm', source: 'fiche' },
  { key: 'crank', label: 'Manivelles', unit: 'mm', source: 'fiche' },
  { key: 'seatpost', label: 'Tige de selle', unit: 'mm', source: 'fiche' },
  { key: 'weight', label: 'Poids', unit: 'kg', source: 'fiche' },
  { key: 'stack', label: 'Stack', unit: 'mm', source: 'indicatif' },
  { key: 'reach', label: 'Reach', unit: 'mm', source: 'indicatif' },
  { key: 'topTube', label: 'Tube horizontal', unit: 'mm', source: 'indicatif' },
  { key: 'seatTube', label: 'Tube de selle', unit: 'mm', source: 'indicatif' },
]

type RowTuple = readonly [string, number, number, number, number, number, number, number, number, number]

const ROWS: readonly RowTuple[] = [
  ['XS', 60, 400, 165, 300, 10.5, 532, 366, 512, 440],
  ['S', 70, 420, 165, 300, 10.7, 553, 373, 531, 480],
  ['M', 80, 440, 172.5, 350, 10.88, 574, 381, 550, 510],
  ['L', 90, 440, 172.5, 350, 10.95, 596, 389, 568, 540],
  ['XL', 100, 460, 175, 350, 10.98, 618, 397, 586, 570],
]

export const GRAVEL_GEOMETRY: readonly GeometryRow[] = ROWS.map(
  ([size, stem, handlebar, crank, seatpost, weight, stack, reach, topTube, seatTube]) => ({
    size,
    stem,
    handlebar,
    crank,
    seatpost,
    weight,
    stack,
    reach,
    topTube,
    seatTube,
  }),
)

export function countColumns(source: GeometrySource): number {
  return GEOMETRY_COLUMNS.filter((column) => column.source === source).length
}

export function formatMeasure(value: number): string {
  return String(value).replace('.', ',')
}
